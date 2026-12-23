import { useEffect, useRef, useState, type ReactNode } from 'react';
import { isAxiosError } from 'axios';
import { useAuth } from '../../context/AuthContext';
import { Toast } from '../ui/Toast';
import type { Query } from '../../services/financeService';

export const primary =
  'inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50';
export const secondary =
  'inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50';
export const link = 'font-medium text-blue-700 underline-offset-4 hover:underline';
export const panel = 'rounded-xl border border-slate-200 bg-white p-5';
export const money = (value?: number | null) =>
  value == null ? '—' : value.toLocaleString('vi-VN') + ' đ';
export const dateVN = (value?: string | null, time = false) =>
  value
    ? new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        dateStyle: 'short',
        ...(time ? { timeStyle: 'short' } : {}),
      }).format(new Date(value))
    : '—';

export function useFinanceRole() {
  const { user } = useAuth();
  return {
    admin: user?.role === 'ADMIN',
    canCollect: ['ADMIN', 'ACCOUNTANT'].includes(user?.role),
  };
}
export function Heading({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </header>
  );
}

export function messageOf(error: unknown) {
  if (isAxiosError(error)) {
    if (error.response?.status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
    return (
      error.response?.data?.error?.message || 'Chưa nhận được phản hồi. Hãy kiểm tra lại kết nối.'
    );
  }
  return error instanceof Error ? error.message : 'Không thể hoàn thành thao tác.';
}

export function useAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function run(task: () => Promise<unknown>, success: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await task();
      setNotice(success);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return {
    run,
    busy,
    error,
    setError,
    setNotice,
    toast: <Toast tone="success" message={notice} onDismiss={() => setNotice('')} />,
  };
}

// Tag the result with its request to avoid rendering a previous invoice during navigation.
export function useResource<T>(load: (signal: AbortSignal) => Promise<T>, key: string, delay = 0) {
  const [revision, setRevision] = useState(0);
  const request = JSON.stringify([key, revision]);
  const [result, setResult] = useState<{ request: string; data?: T; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const start = () => load(signal)
      .then((data) => {
        if (!signal.aborted) setResult({ request, data });
      })
      .catch((err) => {
        if (!signal.aborted) setResult({ request, error: messageOf(err) });
      });
    const timer = delay ? window.setTimeout(start, delay) : undefined;
    if (timer === undefined) start();
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [request, delay]);
  const loading = result?.request !== request;
  const refresh = () => setRevision((n) => n + 1);
  const error = loading ? '' : result?.error || '';
  const fallback = loading ? (
    <p role="status">Đang tải…</p>
  ) : error ? (
    <div role="alert" className={panel}>
      {error}{' '}
      <button className={link} onClick={refresh}>
        Thử lại
      </button>
    </div>
  ) : null;
  return { loading, refresh, error, data: loading ? undefined : result?.data, fallback };
}

type ListLoader<T> = (
  query: Query,
  signal: AbortSignal
) => Promise<{ rows: T[]; totalPages: number; total: number }>;

export function useFinanceList<T>(load: ListLoader<T>, fixed: Query = {}) {
  const [filters, setFilters] = useState<Query>({});
  const [page, setPage] = useState(1);
  const search = String(filters.search ?? '');
  const params = { ...filters, ...fixed, page, limit: 20 };
  const resource = useResource((signal) => load(params, signal), JSON.stringify(params), search ? 250 : 0);
  const { loading, data, error, refresh } = resource;
  const totalPages = Math.max(1, data?.totalPages ?? page);
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  function filter(name: string, value: string) {
    setFilters((previous) => ({ ...previous, [name]: value }));
    setPage(1);
  }
  const table = {
    rows: data?.rows ?? [],
    loading,
    error,
    onRetry: refresh,
    serverQuery: {
      page,
      totalPages,
      search,
      onChange: (next: { page: number; search: string }) => {
        if (next.search !== search) filter('search', next.search);
        else setPage(next.page);
      },
    },
  };
  function resetFilters() {
    setFilters({});
    setPage(1);
  }
  return { table, refresh, filter, filters, resetFilters, total: data?.total };
}
