import { useState } from 'react';
import { Button } from '../../shared/components/Button/Button.js';
import { SkeletonBlock } from '../../shared/components/Skeleton/Skeleton.js';
import { formatVnd } from '../../shared/utils/format.js';
import type { SalesFigures } from './revenueApi.js';

export interface BreakdownRow extends SalesFigures {
  key: string;
  label: string;
}

const numberFormat = new Intl.NumberFormat('vi-VN');
const DEFAULT_PAGE_SIZE = 5;

function formatCount(value: number): string {
  return numberFormat.format(value);
}

/** The figures of one UC14 breakdown as a table. */
export function RevenueBreakdown({
  title,
  labelHeading,
  rows,
  pageSize = DEFAULT_PAGE_SIZE,
  loading = false,
  emptyMessage = 'Chưa có dữ liệu trong kỳ đã chọn.',
}: {
  title: string;
  labelHeading: string;
  rows: BreakdownRow[];
  /** When set, the table shows this many rows at a time with page controls. */
  pageSize?: number;
  loading?: boolean;
  emptyMessage?: string;
}) {
  const [page, setPage] = useState(1);
  // A new report (another range or filter) starts again from the first page.
  const [seenRows, setSeenRows] = useState(rows);
  if (seenRows !== rows) {
    setSeenRows(rows);
    setPage(1);
  }
  const totalPages = pageSize ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1;
  const currentPage = Math.min(page, totalPages);
  const visibleRows = pageSize
    ? rows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : rows;

  return (
    <section className="revenue-panel revenue-breakdown-panel" aria-busy={loading || undefined}>
      <h2>{title}</h2>
      <div className="revenue-table-scroll">
        <table className="revenue-table">
          <thead>
            <tr>
              <th scope="col" className="revenue-table-label-col">
                {labelHeading}
              </th>
              <th scope="col" className="is-number">
                Số vé
              </th>
              <th scope="col" className="is-number">
                Doanh thu
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [0, 1, 2].map((index) => (
                <tr key={index} className="revenue-table-skeleton-row" aria-hidden="true">
                  <td>
                    <SkeletonBlock width="72%" height="1rem" />
                  </td>
                  <td className="is-number">
                    <SkeletonBlock width="48px" height="1rem" />
                  </td>
                  <td className="is-number">
                    <SkeletonBlock width="92px" height="1rem" />
                  </td>
                </tr>
              ))
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={3} className="revenue-table-empty">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className="revenue-table-label-cell">
                    {row.label}
                  </th>
                  <td className="is-number">{formatCount(row.tickets)}</td>
                  <td className="is-number">{formatVnd(row.revenue)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {!loading && totalPages > 1 && (
        <div className="revenue-pagination">
          <Button
            type="button"
            variant="outline"
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
          >
            Trang trước
          </Button>
          <p className="revenue-pagination-info">
            Trang {currentPage} / {totalPages}
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={currentPage >= totalPages}
            onClick={() => setPage(currentPage + 1)}
          >
            Trang sau
          </Button>
        </div>
      )}
    </section>
  );
}
