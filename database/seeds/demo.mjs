// CineHub database seed. Run from the repository root:
//   node --env-file=.env database/seeds/demo.mjs --admin-only   -> the Administrator account only
//   node --env-file=.env database/seeds/demo.mjs                -> the full demo data set
// See database/seeds/README.md.
import console from 'node:console';
import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { URL } from 'node:url';
import bcrypt from 'bcrypt';
import pg from 'pg';
import { accounts, applyIdentities } from './presentation-identities.mjs';

const { Client } = pg;
const legacyIdentities = process.argv.includes('--legacy-identities');
const identityEmail = (email) =>
  legacyIdentities ? email : accounts.find((a) => a.legacyEmail === email)?.email || email;
const ADMIN_EMAIL = identityEmail('admin@scrum84.example.test');

function setting(name) {
  return process.env[name]?.trim() || '';
}

/** One password for every seeded account, stored only as a bcrypt hash (NFR4). */
async function passwordHash() {
  const password = process.env.CINEHUB_DEMO_PASSWORD ?? '';
  if (password.length < 8)
    throw new Error(
      'Set CINEHUB_DEMO_PASSWORD to the password of the seeded accounts (8+ characters).',
    );
  return bcrypt.hash(password, 10);
}

/** Resolve bundled poster paths before opening the database transaction. No network or Storage key required. */
async function resolvePosters(films) {
  const posters = {};
  for (const film of films) {
    await readFile(new URL('../../frontend/public' + film.poster_local, import.meta.url));
    posters[film.title] = film.poster_local;
  }
  return posters;
}

async function main() {
  if (process.env.NODE_ENV === 'production' || setting('CINEHUB_ALLOW_DEMO_SEED') !== '1') {
    throw new Error('Seeding requires CINEHUB_ALLOW_DEMO_SEED=1 and a non-production environment.');
  }
  const connectionString = setting('DATABASE_URL');
  if (!connectionString) throw new Error('Set DATABASE_URL to the migrated database.');
  const adminOnly = process.argv.includes('--admin-only');
  const build2 = process.argv.includes('--build-2');
  if (adminOnly && build2) throw new Error('Choose --admin-only or --build-2, not both.');
  const hash = await passwordHash();
  const passwords = { '*': hash };
  if (build2) {
    // Compatibility login fixtures for the preserved PA4/master cases. No fixed password in Git.
    for (const [name, emails] of [
      ['CUSTOMER', ['customer@cinehub.vn']],
      ['ADMIN', ['admin@cinehub.vn']],
      [
        'DISTRIBUTOR',
        ['distributor@cinehub.vn', 'pending_dist@cinehub.vn', 'rejected_dist@cinehub.vn'],
      ],
    ]) {
      const value = process.env['CINEHUB_DEMO_' + name + '_PASSWORD'];
      if (value !== undefined && value.length < 8)
        throw new Error('CINEHUB_DEMO_' + name + '_PASSWORD must have at least 8 characters.');
      const roleHash = value === undefined ? hash : await bcrypt.hash(value, 10);
      for (const email of emails) passwords[identityEmail(email)] = roleHash;
    }
  }
  // Check bundled assets before opening the transaction; seeding never downloads or uploads posters.
  const films = adminOnly
    ? []
    : JSON.parse(await readFile(new URL('./movies-source.json', import.meta.url), 'utf8'));
  const build2Films = build2
    ? JSON.parse(await readFile(new URL('./build2-movies-source.json', import.meta.url), 'utf8'))
    : [];
  if (
    build2 &&
    (build2Films.length !== 13 || build2Films.some((f, i) => f.fixture_number !== i + 1))
  ) {
    throw new Error('Build-2 needs 13 films with consecutive fixture_number values.');
  }
  const allFilms = [...films, ...build2Films];
  if (new Set(allFilms.map((f) => f.title)).size !== allFilms.length)
    throw new Error('Duplicate seed film title');
  for (const film of allFilms) {
    if (
      !film.title?.trim() ||
      !film.synopsis?.trim() ||
      !film.genres?.length ||
      !Number.isInteger(film.duration_minutes) ||
      film.duration_minutes <= 0 ||
      !['P', 'T13', 'T16', 'T18'].includes(film.age_rating) ||
      !film.source_url?.startsWith('https://') ||
      !/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/.test(film.trailer_url || '') ||
      !film.source_release_date?.match(/^\d{4}-\d{2}-\d{2}$/) ||
      !film.source_checked_on ||
      !film.metadata_sources?.length ||
      !film.trailer_verified?.title ||
      !film.trailer_verified?.author ||
      !film.poster_local?.startsWith('/seed-posters/') ||
      film.poster_local.includes('..')
    ) {
      throw new Error('Incomplete or unsafe seed metadata: ' + film.title);
    }
  }
  const posters = adminOnly ? {} : await resolvePosters([...films, ...build2Films]);
  const sql = adminOnly ? '' : await readFile(new URL('./demo.sql', import.meta.url), 'utf8');

  const build2Sql = build2 ? await readFile(new URL('./build2.sql', import.meta.url), 'utf8') : '';

  const client = new Client({ connectionString });
  try {
    await client.connect();
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(84,67)');
    if (legacyIdentities) {
      const renamed = await client.query(
        'SELECT 1 FROM users WHERE lower(email)=ANY($1::text[]) LIMIT 1',
        [accounts.map((a) => a.email)],
      );
      if (renamed.rowCount)
        throw new Error(
          'Legacy mode refuses a database with current identities. Use a separate historical database.',
        );
    } else {
      // Rename existing fixtures before running SQL so no duplicate owners are created.
      await applyIdentities(client, { existingOnly: true });
    }
    const emailMap = legacyIdentities
      ? {}
      : Object.fromEntries(
          accounts.filter((a) => a.legacyEmail).map((a) => [a.legacyEmail, a.email]),
        );
    await client.query("SELECT set_config('cinehub_demo.email_map', $1, true)", [
      JSON.stringify(emailMap),
    ]);
    await client.query("SELECT set_config('cinehub_demo.name_map', $1, true)", [
      JSON.stringify(
        legacyIdentities ? {} : Object.fromEntries(accounts.map((a) => [a.email, a.name])),
      ),
    ]);
    if (adminOnly) {
      const { rowCount } = await client.query(
        `INSERT INTO users (role, full_name, email, password_hash, status)
         VALUES ('ADMIN', 'Nguyễn Minh Khoa', $1, $2, 'ACTIVE')
         ON CONFLICT (lower(email)) DO NOTHING`,
        [ADMIN_EMAIL, hash],
      );
      await client.query('COMMIT');
      console.log(
        rowCount
          ? `Administrator created: ${ADMIN_EMAIL}`
          : `Administrator already exists: ${ADMIN_EMAIL}`,
      );
      return;
    }

    await client.query("SELECT set_config('cinehub_demo.passwords', $1, true)", [
      JSON.stringify(passwords),
    ]);
    await client.query("SELECT set_config('cinehub_demo.films', $1, true)", [
      JSON.stringify(films),
    ]);
    await client.query("SELECT set_config('cinehub_demo.posters', $1, true)", [
      JSON.stringify(posters),
    ]);
    await client.query("SELECT set_config('cinehub_demo.build2', $1, true)", [build2 ? '1' : '0']);
    await client.query("SELECT set_config('cinehub_demo.build2_films', $1, true)", [
      JSON.stringify(build2Films),
    ]);
    await client.query(sql);
    if (build2) await client.query(build2Sql);
    if (!legacyIdentities) await applyIdentities(client, { existingOnly: !build2 });
    await client.query('COMMIT');
    console.log(
      build2
        ? 'CineHub build-2 seed complete (SCRUM-152).'
        : 'CineHub demo seed complete (SCRUM-84).',
    );
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error('Seed failed:', error.message);
  if (error.code) console.error('Error code:', error.code);
  process.exitCode = 1;
});
