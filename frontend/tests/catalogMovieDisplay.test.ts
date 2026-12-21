import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/features/auth/AuthContext.js';
import type { MovieDetails, Showtime } from '../src/features/catalog/catalogApi.js';
import { MovieDetailsView } from '../src/features/catalog/MovieDetailsPage.js';
import { MovieCard } from '../src/shared/components/Card/MovieCard.js';

test('MovieCard omits "Khởi chiếu" and releaseDate for Coming Soon movies (UC04/UC05/UC23)', () => {
  const html = renderToStaticMarkup(
    createElement(MovieCard, {
      movie: {
        id: '101',
        title: 'Phim Sắp Chiếu Test',
        durationMin: 120,
        releaseDate: '2026-12-25',
        posterUrl: null,
        genres: ['Hành động', 'Phiêu lưu'],
        group: 'COMING_SOON',
      },
    }),
  );

  assert.match(html, /Phim Sắp Chiếu Test/);
  assert.match(html, /Hành động, Phiêu lưu/);
  assert.match(html, /120 phút/);
  assert.match(html, /Sắp chiếu/);
  assert.match(html, /Chi tiết/);
  assert.doesNotMatch(html, /Khởi chiếu/i);
  assert.doesNotMatch(html, /25\/12\/2026/);
  assert.doesNotMatch(html, /2026-12-25/);
  assert.doesNotMatch(html, /Đặt vé/);
});

test('MovieCard accepts optional releaseDate and renders booking action for Now Showing', () => {
  const html = renderToStaticMarkup(
    createElement(MovieCard, {
      movie: {
        id: '102',
        title: 'Phim Đang Chiếu Test',
        durationMin: 105,
        posterUrl: null,
        genres: ['Tâm lý'],
        group: 'NOW_SHOWING',
      },
    }),
  );

  assert.match(html, /Phim Đang Chiếu Test/);
  assert.match(html, /105 phút/);
  assert.match(html, /Chi tiết/);
  assert.match(html, /Đặt vé/);
  assert.doesNotMatch(html, /Khởi chiếu/i);
  assert.doesNotMatch(html, /Sắp chiếu/);
});

test('MovieDetailsView omits releaseDate row, release year, and empty credits list when no showtimes (UC06)', () => {
  const movie: MovieDetails = {
    id: '201',
    title: 'Phim Sắp Chiếu Chi Tiết',
    durationMin: 118,
    releaseDate: '2024-03-15',
    posterUrl: null,
    genres: ['Khoa học viễn tưởng'],
    group: 'COMING_SOON',
    synopsis: 'Mô tả phim không tiết lộ nội dung.',
    trailerUrl: null,
  };

  const html = renderToStaticMarkup(
    createElement(
      AuthProvider,
      null,
      createElement(MovieDetailsView, {
        movie,
        showtimes: [],
        onMovieUnavailable: () => undefined,
      }),
    ),
  );

  assert.match(html, /Phim Sắp Chiếu Chi Tiết/);
  assert.match(html, /Sắp chiếu/);
  assert.match(html, /118 phút/);
  assert.match(html, /Chưa có suất chiếu cho phim này\./);
  assert.doesNotMatch(html, /Khởi chiếu/i);
  assert.doesNotMatch(html, /15\/03\/2024/);
  assert.doesNotMatch(html, /2024/);
  assert.doesNotMatch(html, /details-credits/);
});

test('MovieDetailsView renders formats credits without releaseDate or release year for Now Showing (UC06)', () => {
  const movie: MovieDetails = {
    id: '202',
    title: 'Phim Đang Chiếu Chi Tiết',
    durationMin: 132,
    releaseDate: '2023-07-09',
    posterUrl: null,
    genres: ['Hành động'],
    group: 'NOW_SHOWING',
    synopsis: 'Nội dung phim đang chiếu.',
    trailerUrl: null,
  };
  const showtimes: Showtime[] = [
    {
      id: 'st-1',
      startTime: '2026-12-20T12:30:00.000Z',
      date: '2026-12-20',
      time: '19:30',
      room: { id: 'r-1', name: 'Phòng 01', screenType: 'IMAX' },
      availableSeats: 40,
      prices: [{ seatType: 'STANDARD', price: 110000 }],
    },
  ];

  const html = renderToStaticMarkup(
    createElement(
      AuthProvider,
      null,
      createElement(MovieDetailsView, {
        movie,
        showtimes,
        onMovieUnavailable: () => undefined,
      }),
    ),
  );

  assert.match(html, /Đang chiếu/);
  assert.match(html, /132 phút/);
  assert.match(html, /details-credits/);
  assert.match(html, /Định dạng/);
  assert.match(html, /IMAX/);
  assert.match(html, /20\/12\/2026/);
  assert.match(html, /Chọn suất chiếu/);
  assert.doesNotMatch(html, /Khởi chiếu/i);
  assert.doesNotMatch(html, /09\/07\/2023/);
  assert.doesNotMatch(html, /2023/);
});
