import { useEffect, useId, useState } from 'react';
import { navigate } from '../../app/router.js';
import { ApiError, apiRequest } from '../../shared/api/http.js';
import { SkeletonBlock, SkeletonRegion } from '../../shared/components/Skeleton/Skeleton.js';
import { formatViDateTime } from '../../shared/utils/format.js';
import { useAuth } from '../auth/AuthContext.js';
import { extractDistributorErrorMessage, isSessionExpiredError } from './distributorApi.js';

type Notice = { id: string; message: string; createdAt: string };
type NoticePage = { items: Notice[]; page: number; size: number; totalItems: number };

function readStorageKey(userId?: string): string {
  return `cinehub_read_notices_${userId ?? 'anon'}`;
}

function loadReadIds(userId?: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(readStorageKey(userId));
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((item): item is string => typeof item === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveReadIds(userId: string | undefined, ids: Set<string>): void {
  try {
    window.localStorage.setItem(readStorageKey(userId), JSON.stringify([...ids]));
  } catch {
    // Ignore storage quota or private browsing restrictions.
  }
}

function BellIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

function RefreshIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** Remounted by owner ID so switching accounts never retains another owner's notices. */
export function DistributorNotifications() {
  const { session, clearSession } = useAuth();
  const ownerId = session?.userId;
  const heading = useId();
  const panelId = useId();
  const [page, setPage] = useState<NoticePage | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(() => loadReadIds(ownerId));

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({ size: '5', page: String(pageNumber) });
    apiRequest<NoticePage>(`/distributor/notifications?${query}`)
      .then((data) => {
        if (!active) return;
        setPage((old) => {
          const items = pageNumber > 1 ? [...(old?.items ?? []), ...data.items] : data.items;
          return { ...data, items: [...new Map(items.map((item) => [item.id, item])).values()] };
        });
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (isSessionExpiredError(cause)) {
          clearSession();
          navigate('/login');
          return;
        }
        const fallback = 'Không tải được thông báo. Vui lòng thử lại.';
        setError(
          cause instanceof ApiError && (cause.status >= 500 || cause.code === 'INTERNAL_ERROR')
            ? fallback
            : extractDistributorErrorMessage(cause, fallback),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pageNumber, revision, clearSession]);

  function refresh() {
    setLoading(true);
    setError('');
    setPageNumber(1);
    setRevision((value) => value + 1);
  }

  function retry() {
    setLoading(true);
    setError('');
    setRevision((value) => value + 1);
  }

  function markAsRead(id: string) {
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      saveReadIds(ownerId, next);
      return next;
    });
  }

  function markAllAsRead() {
    if (!page || page.items.length === 0) return;
    setReadIds((prev) => {
      const next = new Set(prev);
      for (const item of page.items) next.add(item.id);
      saveReadIds(ownerId, next);
      return next;
    });
  }

  const items = page?.items ?? [];
  const unreadCount = items.filter((item) => !readIds.has(item.id)).length;
  const hasMore = !error && page !== null && page.page * page.size < page.totalItems;
  const showInitialSkeleton = loading && page === null;

  return (
    <section className="distributor-notifications" aria-labelledby={heading} aria-busy={loading}>
      <div className="distributor-notifications-header">
        <div className="distributor-notifications-title-row">
          <span className="distributor-notifications-icon-wrap" aria-hidden="true">
            <BellIcon className="portal-btn-svg" />
          </span>
          <h2 id={heading}>Thông báo</h2>
          {!error && items.length > 0 && unreadCount > 0 && (
            <span className="distributor-notifications-count sr-tabular">
              {unreadCount} chưa đọc
            </span>
          )}
        </div>
        <div className="distributor-notifications-actions">
          {!collapsed && !error && unreadCount > 0 && (
            <button
              type="button"
              className="btn btn-quiet distributor-notifications-action-btn"
              onClick={markAllAsRead}
            >
              <CheckIcon className="distributor-notifications-btn-icon" />
              <span>Đánh dấu đã đọc</span>
            </button>
          )}
          {!collapsed && (
            <button
              type="button"
              className="btn btn-outline distributor-notifications-action-btn"
              disabled={loading}
              onClick={refresh}
            >
              <RefreshIcon className="distributor-notifications-btn-icon" />
              <span>Tải lại thông báo</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-outline distributor-notifications-action-btn distributor-notifications-toggle-btn"
            aria-expanded={!collapsed}
            aria-controls={panelId}
            onClick={() => setCollapsed((value) => !value)}
          >
            <span>{collapsed ? 'Mở rộng' : 'Thu gọn'}</span>
            <ChevronIcon
              className={`distributor-notifications-chevron${collapsed ? '' : ' is-expanded'}`}
            />
          </button>
        </div>
      </div>

      <div id={panelId} className="distributor-notifications-body" hidden={collapsed}>
        {error && (
          <div className="distributor-error-box distributor-notifications-error" role="alert">
            <p>
              <span aria-hidden="true">(!) </span>
              {error}
            </p>
            <button type="button" className="btn btn-outline" disabled={loading} onClick={retry}>
              Thử lại
            </button>
          </div>
        )}

        <p role="status" className="distributor-notifications-status sr-only">
          {loading
            ? 'Đang tải thông báo…'
            : !error && items.length === 0
              ? 'Chưa có thông báo nào.'
              : !error && page
                ? `Đã tải ${items.length} trên tổng số ${page.totalItems} thông báo, ${unreadCount} chưa đọc.`
                : ''}
        </p>

        {showInitialSkeleton && (
          <SkeletonRegion label="Đang tải thông báo…">
            <ul className="distributor-notifications-skeleton">
              {[0, 1, 2].map((index) => (
                <li key={index} className="distributor-notifications-skeleton-item">
                  <SkeletonBlock width="82%" height="1rem" />
                  <SkeletonBlock width="40%" height="0.875rem" />
                </li>
              ))}
            </ul>
          </SkeletonRegion>
        )}

        {!loading && !error && page && items.length === 0 && (
          <div className="distributor-notifications-empty">
            <span className="distributor-notifications-empty-icon" aria-hidden="true">
              <BellIcon className="distributor-notifications-empty-svg" />
            </span>
            <p className="distributor-notifications-empty-title">Chưa có thông báo nào</p>
            <p className="distributor-notifications-empty-desc">
              Các cập nhật duyệt phim và yêu cầu suất chiếu sẽ hiển thị tại đây.
            </p>
          </div>
        )}

        {items.length > 0 && (
          <ul className="distributor-notifications-list">
            {items.map((notice) => {
              const isRead = readIds.has(notice.id);
              return (
                <li
                  key={notice.id}
                  className={`distributor-notification-item${isRead ? ' is-read' : ' is-unread'}`}
                >
                  <div className="distributor-notification-main">
                    <span
                      className={`distributor-notification-state${isRead ? ' is-read' : ' is-unread'}`}
                    >
                      {isRead ? 'Đã đọc' : 'Mới'}
                    </span>
                    <p className="distributor-notification-message">{notice.message}</p>
                  </div>
                  <div className="distributor-notification-side">
                    <time dateTime={notice.createdAt} className="sr-tabular">
                      {formatViDateTime(notice.createdAt)}
                    </time>
                    {!isRead && (
                      <button
                        type="button"
                        className="distributor-notification-mark-btn"
                        onClick={() => markAsRead(notice.id)}
                      >
                        <CheckIcon className="distributor-notifications-btn-icon" />
                        <span>Đánh dấu đã đọc</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!error && page && items.length > 0 && (
          <div className="distributor-notifications-more">
            <p className="distributor-notifications-summary sr-tabular">
              Hiển thị {items.length} / {page.totalItems} thông báo
            </p>
            {hasMore && (
              <button
                type="button"
                className="btn btn-outline distributor-notifications-more-btn"
                disabled={loading}
                onClick={() => {
                  setLoading(true);
                  setError('');
                  setPageNumber(page.page + 1);
                }}
              >
                {loading ? 'Đang tải…' : 'Xem thông báo cũ hơn'}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
