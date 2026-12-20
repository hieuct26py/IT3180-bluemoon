import { useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { EmptyState } from './EmptyState';
import { LoadingSkeleton } from './LoadingSkeleton';

const pageButton =
  'inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 hover:bg-slate-50 disabled:opacity-40';

/**
 * Local rows are filtered and paged here. For server data, pass serverQuery
 * { search, page, totalPages, onChange } and only the current page of rows.
 * Columns use { key, label, render(row)?, align?, searchable? }.
 */
export function DataTable({
  caption,
  columns,
  rows = [],
  rowKey = 'id',
  pageSize = 20,
  serverQuery,
  searchLabel = 'Tìm kiếm',
  loading = false,
  error,
  onRetry,
  emptyState,
}) {
  const [localQuery, setLocalQuery] = useState({ search: '', page: 1 });
  const { search = '', page = 1 } = serverQuery ?? localQuery;
  const update = serverQuery ? serverQuery.onChange : setLocalQuery;
  const term = search.trim().toLocaleLowerCase('vi');
  const matches =
    serverQuery || !term
      ? rows
      : rows.filter((row) =>
          columns.some(
            ({ key, searchable }) =>
              searchable !== false &&
              String(row[key] ?? '')
                .toLocaleLowerCase('vi')
                .includes(term)
          )
        );
  const limit = Math.max(1, pageSize);
  const pages = Math.max(1, serverQuery?.totalPages ?? Math.ceil(matches.length / limit));
  const current = Math.max(1, Math.min(page, pages));
  const visible = serverQuery ? rows : matches.slice((current - 1) * limit, current * limit);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white text-sm text-slate-700">
      {searchLabel && (
        <label className="relative m-4 block max-w-md">
          <Search aria-hidden="true" className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <span className="sr-only">{searchLabel}</span>
          <input
            type="search"
            placeholder={searchLabel}
            value={search}
            onChange={(event) => update({ search: event.target.value, page: 1 })}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 focus:outline-blue-600"
          />
        </label>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left" aria-busy={loading}>
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-slate-50">
            <tr>
              {columns.map(({ key, label, align }) => (
                <th
                  key={key}
                  scope="col"
                  className={`px-4 py-3 font-semibold ${align === 'right' ? 'text-right' : ''}`}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!loading &&
              !error &&
              visible.map((row) => (
                <tr key={row[rowKey]} className="hover:bg-slate-50">
                  {columns.map(({ key, render, align }) => (
                    <td
                      key={key}
                      className={`px-4 py-3 ${align === 'right' ? 'text-right tabular-nums' : ''}`}
                    >
                      {render ? render(row) : (row[key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <div role="alert" className="p-5 text-center text-red-700">
          {error}
          {onRetry && (
            <button type="button" onClick={onRetry} className="ml-3 font-medium underline">
              Thử lại
            </button>
          )}
        </div>
      ) : (
        !visible.length &&
        (term ? (
          <EmptyState
            title="Không tìm thấy kết quả"
            action={
              <button
                type="button"
                className="font-medium text-blue-700"
                onClick={() => update({ search: '', page: 1 })}
              >
                Xóa tìm kiếm
              </button>
            }
          />
        ) : (
          (emptyState ?? <EmptyState />)
        ))
      )}
      {pages > 1 && !error && (
        <nav
          aria-label={`Phân trang ${caption}`}
          className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3"
        >
          <span aria-live="polite">
            Trang {current} / {pages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              className={pageButton}
              disabled={loading || current === 1}
              onClick={() => update({ search, page: current - 1 })}
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              Trước
            </button>
            <button
              type="button"
              className={pageButton}
              disabled={loading || current === pages}
              onClick={() => update({ search, page: current + 1 })}
            >
              Sau
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
