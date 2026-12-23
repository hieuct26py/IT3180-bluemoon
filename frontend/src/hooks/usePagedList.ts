import { useEffect, useRef, useState } from 'react';
import { apiClient } from '../services/apiClient';
import { cleanParams } from '../services/serviceHelpers';

export function usePagedList<Row>(endpoint: string) {
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const lastSearch = useRef('');

  useEffect(() => {
    const search = filters.search ?? '';
    if (search.trim().length > 100) {
      setLoading(false);
      setError('Từ khóa tìm kiếm tối đa 100 ký tự.');
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError('');
    function load() {
      lastSearch.current = search;
      apiClient.get(endpoint, {
        params: cleanParams({ ...filters, search: search.trim(), page, limit: 20 }), signal, timeout: 15000,
      }).then(({ data }) => {
        if (signal.aborted) return;
        const count = data?.meta?.totalPages;
        if (!Array.isArray(data?.data) || !Number.isSafeInteger(count) || count < 0) {
          throw new Error('Invalid page response');
        }
        const pages = Math.max(1, count);
        setTotalPages(pages);
        setRows(data.data);
        if (page > pages) setPage(pages);
      }).catch((err) => {
        if (signal.aborted) return;
        setError(err.response?.status === 403
          ? 'Bạn không có quyền xem dữ liệu này.'
          : 'Không thể tải danh sách. Vui lòng kiểm tra bộ lọc và kết nối.');
      }).finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    }
    // Keep the input responsive and cancel stale results as soon as the query changes.
    const timer = search && search !== lastSearch.current ? window.setTimeout(load, 250) : undefined;
    if (timer === undefined) load();
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [endpoint, filters, page, revision]);

  function apply(next: Record<string, string>) {
    setPage(1);
    setFilters(next);
  }

  const refresh = () => setRevision((current) => current + 1);
  const table = {
    rows, loading, error, onRetry: refresh,
    serverQuery: {
      search: filters.search ?? '', page, totalPages,
      onChange: (next: { search: string; page: number }) => {
        if (next.search !== (filters.search ?? '')) apply({ ...filters, search: next.search });
        else setPage(next.page);
      },
    },
  };
  return { filters, apply, refresh, table };
}
