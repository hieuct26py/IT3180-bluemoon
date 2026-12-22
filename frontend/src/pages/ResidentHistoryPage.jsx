import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, RotateCcw } from 'lucide-react';
import { fetchAllHouseholds, residentService } from '../services/residentService';

const CHANGE_TYPE_META = {
  MOVE_IN: {
    label: 'Chuyển đến',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  BIRTH: {
    label: 'Mới sinh',
    className: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  MOVE_OUT: {
    label: 'Chuyển đi',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  DEATH: {
    label: 'Qua đời',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
  SPLIT: {
    label: 'Tách hộ',
    className: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  CHANGE_HEAD: {
    label: 'Đổi chủ hộ',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  UPDATE_RELATIONSHIP: {
    label: 'Đổi quan hệ',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
};

const INITIAL_FILTERS = {
  changeType: '',
  householdId: '',
  from: '',
  to: '',
};

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

export function ResidentHistoryPage() {
  const [histories, setHistories] = useState([]);
  const [households, setHouseholds] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestIdRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    fetchAllHouseholds({}, { isCancelled: () => cancelled })
      .then((list) => {
        if (!cancelled) {
          setHouseholds(list);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHouseholds([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadHistory = useCallback(async () => {
    if (filters.from && filters.to && filters.to < filters.from) {
      requestIdRef.current += 1;
      setError('Ngày kết thúc không được trước ngày bắt đầu.');
      setHistories([]);
      setLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await residentService.getResidentHistory({
        ...filters,
        page,
        limit: 20,
      });
      if (requestId !== requestIdRef.current) return;
      setHistories(Array.isArray(res.data) ? res.data : []);
      if (res.meta) {
        setMeta(res.meta);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err?.response?.data?.error?.message || 'Không thể tải lịch sử biến động nhân khẩu.');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [filters, page]);

  useEffect(() => {
    void loadHistory();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadHistory]);

  const handleFilterChange = (field, value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setPage(1);
    setFilters(INITIAL_FILTERS);
  };

  const totalPages = Math.max(1, meta.totalPages || 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <History className="h-6 w-6 text-blue-600" />
            <span>Lịch sử Biến động Nhân khẩu</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi chuyển đến, mới sinh, chuyển đi, tách hộ và đổi chủ hộ (
            {meta.total || histories.length} bản ghi)
          </p>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          aria-label="Lọc loại biến động"
          value={filters.changeType}
          onChange={(e) => handleFilterChange('changeType', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả loại biến động</option>
          {Object.entries(CHANGE_TYPE_META).map(([key, item]) => (
            <option key={key} value={key}>
              {item.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo hộ khẩu"
          value={filters.householdId}
          onChange={(e) => handleFilterChange('householdId', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả hộ khẩu</option>
          {households.map((hh) => (
            <option key={hh.id} value={hh.id}>
              {hh.householdCode}
              {hh.apartment?.code ? ` (${hh.apartment.code})` : ''}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="Từ ngày"
          title="Từ ngày"
          value={filters.from}
          onChange={(e) => handleFilterChange('from', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <input
          type="date"
          aria-label="Đến ngày"
          title="Đến ngày"
          value={filters.to}
          onChange={(e) => handleFilterChange('to', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <button
          type="button"
          onClick={handleResetFilters}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Đặt lại</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadHistory()}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Ngày biến động</th>
                <th className="px-4 py-3 font-semibold">Loại biến động</th>
                <th className="px-4 py-3 font-semibold">Nhân khẩu</th>
                <th className="px-4 py-3 font-semibold">Hộ khẩu</th>
                <th className="px-4 py-3 font-semibold">Ghi chú</th>
                <th className="px-4 py-3 font-semibold">Người ghi nhận</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Đang tải lịch sử biến động...
                  </td>
                </tr>
              ) : histories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Không có bản ghi biến động nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                histories.map((item) => {
                  const typeMeta = CHANGE_TYPE_META[item.changeType] || {
                    label: item.changeType,
                    className: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  const householdId = item.household?.id || item.householdId;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {formatDate(item.changeDate)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${typeMeta.className}`}
                        >
                          {typeMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {item.resident?.fullName || '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {householdId ? (
                          <Link
                            to={`/households/${householdId}`}
                            className="text-blue-600 font-medium hover:underline"
                          >
                            {item.household?.householdCode || householdId}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{item.note || '—'}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {item.recordedBy?.fullName || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <span>
            Trang {page} / {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-300 disabled:opacity-50 hover:bg-slate-50 cursor-pointer"
            >
              Trước
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 disabled:opacity-50 hover:bg-slate-50 cursor-pointer"
            >
              Sau
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
