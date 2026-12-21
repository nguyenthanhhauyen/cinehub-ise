import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { PgCatalogRepository } from './catalog.repository.js';
import { CatalogService } from './catalog.service.js';
import { CatalogError } from './catalog.types.js';

const url = process.env.TEST_DATABASE_URL;

// 18:00 UTC on 17/11 is already 01:00 on 18/11 in Ho Chi Minh City: the local day must be used.
const AS_OF = new Date('2026-11-17T18:00:00Z');

describe('Movie catalog on real PostgreSQL', { skip: !url, concurrency: false }, () => {
  const schema = 'catalog_' + randomUUID().replaceAll('-', '');
  let admin: pg.Pool;
  let pool: pg.Pool;
  let service: CatalogService;

  before(async () => {
    if (!url || !/test/i.test(new URL(url).pathname))
      throw new Error('Use an explicitly named test database');
    admin = new pg.Pool({ connectionString: url, max: 1 });
    await admin.query('CREATE SCHEMA ' + schema);
    pool = new pg.Pool({ connectionString: url, options: '-c search_path=' + schema, max: 5 });
    await pool.query(
      await readFile(new URL('./test-fixtures/catalog-schema.sql', import.meta.url), 'utf8'),
    );
    await pool.query(`
      INSERT INTO users (id, role) VALUES (1, 'DISTRIBUTOR');
      INSERT INTO genres (id, name) VALUES (1, 'Khoa Học'), (2, 'Hành Động');
      INSERT INTO movies (id, distributor_id, title, synopsis, duration_min, release_date,
                          trailer_url, status) VALUES
        (1, 1, 'Now A', 'Synopsis A', 120, '2026-11-18', 'https://example.test/a', 'APPROVED'),
        (2, 1, 'Now B', 'Synopsis B', 90,  '2026-11-10', NULL, 'APPROVED'),
        (3, 1, 'Soon',  'Synopsis C', 100, '2026-11-19', NULL, 'APPROVED'),
        (4, 1, 'Draft', 'Synopsis D', 100, '2026-11-01', NULL, 'DRAFT');
      INSERT INTO movie_genres VALUES (1, 1), (1, 2), (3, 2);
      INSERT INTO rooms (id, name, screen_type) VALUES (1, 'R1', '2D'), (2, 'R2', 'IMAX');
      INSERT INTO seat_types (id, code) VALUES (1, 'STANDARD'), (2, 'VIP'), (3, 'COUPLE');
      INSERT INTO seat_type_prices (seat_type_id, price, effective_from) VALUES
        (1, 80000,  '2026-01-01T00:00:00Z'),
        (1, 90000,  '2026-11-01T00:00:00Z'),
        (1, 99000,  '2026-12-01T00:00:00Z'),
        (2, 120000, '2026-01-01T00:00:00Z'),
        (3, 200000, '2026-01-01T00:00:00Z');
      INSERT INTO seats (id, room_id, row_label, seat_number, seat_type_id, is_blocked) VALUES
        (1, 1, 'A', 1, 1, FALSE), (2, 1, 'A', 2, 1, FALSE),
        (3, 1, 'B', 1, 2, FALSE), (4, 1, 'B', 2, 2, TRUE),
        (5, 2, 'A', 1, 1, FALSE);
      INSERT INTO showtimes (id, movie_id, room_id, start_time, end_time, status) VALUES
        (1, 1, 1, '2026-11-17T17:00:00Z', '2026-11-17T19:15:00Z', 'SCHEDULED'),
        (2, 1, 1, '2026-11-18T07:00:00Z', '2026-11-18T09:15:00Z', 'SCHEDULED'),
        (3, 1, 2, '2026-11-18T18:30:00Z', '2026-11-18T20:45:00Z', 'SCHEDULED'),
        (4, 1, 2, '2026-11-18T10:00:00Z', '2026-11-18T12:15:00Z', 'CANCELLED'),
        (5, 4, 1, '2026-11-19T07:00:00Z', '2026-11-19T09:15:00Z', 'SCHEDULED'),
        (6, 2, 1, '2026-11-18T09:00:00Z', '2026-11-18T10:45:00Z', 'SCHEDULED');
      INSERT INTO showtime_seat_inventory (showtime_id, seat_id, state, expires_at) VALUES
        (2, 1, 'AVAILABLE', NULL),
        (2, 2, 'SOLD', NULL),
        (2, 3, 'HELD', '2026-11-17T17:59:00Z'),
        (2, 4, 'AVAILABLE', NULL),
        (3, 5, 'HELD', '2026-11-17T18:05:00Z');
    `);
    service = new CatalogService(new PgCatalogRepository(pool), () => AS_OF);
  });

  after(async () => {
    await pool?.end();
    await admin?.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
    await admin?.end();
  });

  test('Now Showing lists approved movies with scheduled showtimes from today, earliest first', async () => {
    const page = await service.listMovies({ group: 'NOW_SHOWING' });
    assert.deepEqual(
      page.data.map((m) => [m.id, m.group]),
      [
        ['1', 'NOW_SHOWING'],
        ['2', 'NOW_SHOWING'],
      ],
    );
    assert.deepEqual(page.data[0]!.genres, ['Hành Động', 'Khoa Học']);
    assert.equal(page.data[0]!.releaseDate, '2026-11-18');
    assert.deepEqual(page.meta, { page: 1, pageSize: 12, total: 2 });
  });

  test('Coming Soon lists approved movies with no scheduled showtime from today on', async () => {
    const page = await service.listMovies({ group: 'COMING_SOON' });
    assert.deepEqual(
      page.data.map((m) => [m.title, m.group]),
      [['Soon', 'COMING_SOON']],
    );
  });

  test('pages keep the total even past the last page', async () => {
    const second = await service.listMovies({ page: '2', pageSize: '1' });
    assert.deepEqual(
      second.data.map((m) => m.id),
      ['2'],
    );
    const beyond = await service.listMovies({ page: '9', pageSize: '1' });
    assert.deepEqual(beyond.data, []);
    assert.equal(beyond.meta.total, 2);
  });

  test('a keyword or genre search without status or date still runs (UC05)', async () => {
    assert.equal((await service.searchMovies({ q: 'no such film' })).meta.total, 0);
    assert.equal((await service.searchMovies({ q: 'Now' })).meta.total, 2);
    assert.equal((await service.searchMovies({ genre: '2' })).meta.total, 2);
  });

  test('details of an unpublished movie are not found (UC06 A1)', async () => {
    const details = await service.getMovie('1');
    assert.equal(details.synopsis, 'Synopsis A');
    assert.equal(details.trailerUrl, 'https://example.test/a');
    await assert.rejects(service.getMovie('4'), CatalogError);
    await assert.rejects(service.listShowtimes('4'), CatalogError);
  });

  test('showtimes: only upcoming scheduled ones, with local date, prices and free seats', async () => {
    const showtimes = await service.listShowtimes('1');
    assert.deepEqual(showtimes, [
      {
        id: '2',
        startTime: '2026-11-18T07:00:00.000Z',
        date: '2026-11-18',
        time: '14:00',
        room: { id: '1', name: 'R1', screenType: '2D' },
        // A1 available + B1 whose hold expired; A2 is sold and B2 is blocked.
        availableSeats: 2,
        prices: [
          { seatType: 'STANDARD', price: 90000 },
          { seatType: 'VIP', price: 120000 },
        ],
      },
      {
        id: '3',
        startTime: '2026-11-18T18:30:00.000Z',
        date: '2026-11-19',
        time: '01:30',
        room: { id: '2', name: 'R2', screenType: 'IMAX' },
        availableSeats: 0,
        prices: [{ seatType: 'STANDARD', price: 90000 }],
      },
    ]);
  });

  test('a movie without upcoming showtimes returns an empty list (UC06 A2)', async () => {
    assert.deepEqual(await service.listShowtimes('3'), []);
  });

  test('showtime-based grouping ignores release_date, excludes CANCELLED/past/unapproved, and respects +07:00 midnight (SCRUM-192)', async () => {
    // AS_OF = 2026-11-17T18:00:00Z = 2026-11-18 01:00:00+07.
    // Local today starts at 2026-11-17T17:00:00Z (2026-11-18 00:00:00+07).
    await pool.query(`
      INSERT INTO movies (id, distributor_id, title, synopsis, duration_min, release_date,
                          trailer_url, status) VALUES
        (10, 1, 'Alpha No Showtime', 'Syn', 100, '2026-11-18', NULL, 'APPROVED'),
        (11, 1, 'Cancelled Only',    'Syn', 100, '2026-11-10', NULL, 'APPROVED'),
        (12, 1, 'Yesterday LastSec', 'Syn', 100, '2026-11-10', NULL, 'APPROVED'),
        (13, 1, 'Today Midnight',    'Syn', 100, '2026-12-31', NULL, 'APPROVED'),
        (14, 1, 'Pending Film',      'Syn', 100, '2026-11-18', NULL, 'PENDING'),
        (15, 1, 'Rejected Film',     'Syn', 100, '2026-11-18', NULL, 'REJECTED');
      INSERT INTO showtimes (id, movie_id, room_id, start_time, end_time, status) VALUES
        (100, 11, 1, '2026-11-18T10:00:00Z', '2026-11-18T12:00:00Z', 'CANCELLED'),
        (101, 12, 1, '2026-11-17T16:59:59Z', '2026-11-17T18:59:59Z', 'SCHEDULED'),
        (102, 13, 1, '2026-11-17T17:00:00Z', '2026-11-17T19:00:00Z', 'SCHEDULED'),
        (103, 14, 1, '2026-11-18T08:00:00Z', '2026-11-18T10:00:00Z', 'SCHEDULED'),
        (104, 15, 1, '2026-11-18T08:00:00Z', '2026-11-18T10:00:00Z', 'SCHEDULED');
    `);
    try {
      // Movie 10 (release_date = today, 0 showtimes), 11 (only CANCELLED), 12 (23:59:59+07 yesterday)
      // must all be COMING_SOON; Movie 13 (future release_date, 00:00:00+07 today showtime) is NOW_SHOWING.
      // Movies 14 (PENDING) and 15 (REJECTED) must never appear.
      const nowShowing = await service.listMovies({ group: 'NOW_SHOWING' });
      assert.deepEqual(
        nowShowing.data.map((m) => [m.id, m.group]),
        [
          ['1', 'NOW_SHOWING'], // 2026-11-17T17:00:00Z, title 'Now A'
          ['13', 'NOW_SHOWING'], // 2026-11-17T17:00:00Z, title 'Today Midnight'
          ['2', 'NOW_SHOWING'], // 2026-11-18T09:00:00Z, title 'Now B'
        ],
      );

      const comingSoon = await service.listMovies({ group: 'COMING_SOON' });
      // Alphabetical by title (ignoring release_date).
      assert.deepEqual(
        comingSoon.data.map((m) => [m.id, m.title, m.group]),
        [
          ['10', 'Alpha No Showtime', 'COMING_SOON'],
          ['11', 'Cancelled Only', 'COMING_SOON'],
          ['3', 'Soon', 'COMING_SOON'],
          ['12', 'Yesterday LastSec', 'COMING_SOON'],
        ],
      );

      // UC06 details reflect showtime-derived group; PENDING/REJECTED return 404.
      assert.equal((await service.getMovie('10')).group, 'COMING_SOON');
      assert.equal((await service.getMovie('13')).group, 'NOW_SHOWING');
      await assert.rejects(service.getMovie('14'), CatalogError);
      await assert.rejects(service.getMovie('15'), CatalogError);

      // UC05 search orders NOW_SHOWING (by earliest showtime) before COMING_SOON (alphabetical).
      const allSearch = await service.searchMovies({ pageSize: '20' });
      assert.deepEqual(
        allSearch.data.map((m) => [m.id, m.group]),
        [
          ['1', 'NOW_SHOWING'],
          ['13', 'NOW_SHOWING'],
          ['2', 'NOW_SHOWING'],
          ['10', 'COMING_SOON'],
          ['11', 'COMING_SOON'],
          ['3', 'COMING_SOON'],
          ['12', 'COMING_SOON'],
        ],
      );
      assert.deepEqual(
        (await service.searchMovies({ status: 'COMING_SOON' })).data.map((m) => m.id),
        ['10', '11', '3', '12'],
      );
      assert.deepEqual(
        (await service.searchMovies({ status: 'NOW_SHOWING' })).data.map((m) => m.id),
        ['1', '13', '2'],
      );

      // Adding a SCHEDULED showtime for Movie 10 moves it from COMING_SOON to NOW_SHOWING.
      await pool.query(`
        INSERT INTO showtimes (id, movie_id, room_id, start_time, end_time, status)
        VALUES (105, 10, 2, '2026-11-18T06:00:00Z', '2026-11-18T08:00:00Z', 'SCHEDULED')
      `);
      assert.equal((await service.getMovie('10')).group, 'NOW_SHOWING');
      assert.deepEqual(
        (await service.listMovies({ group: 'NOW_SHOWING' })).data.map((m) => m.id),
        ['1', '13', '10', '2'], // 10 (06:00Z) ranks ahead of 2 (09:00Z) despite newer release_date
      );
      assert.deepEqual(
        (await service.listMovies({ group: 'COMING_SOON' })).data.map((m) => m.id),
        ['11', '3', '12'],
      );
    } finally {
      await pool.query('DELETE FROM showtimes WHERE id >= 100');
      await pool.query('DELETE FROM movies WHERE id >= 10');
    }
  });
});
