import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarClock, ClipboardList, Plus, RotateCcw, Search, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../config/navigation';
import { residentService } from '../services/residentService';
import { TemporaryResidenceModal } from '../components/residents/TemporaryResidenceModal';

const TYPE_META = {
  TEMPORARY_RESIDENCE: {
    label: 'Tạm trú',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  TEMPORARY_ABSENCE: {
    label: 'Tạm vắng',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
};

const STATUS_META = {
  ACTIVE: {
    label: 'Đang hiệu lực',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  EXPIRED: {
    label: 'Đã hết hạn',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  CANCELLED: {
    label: 'Đã hủy',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
};

const INITIAL_FILTERS = {
  search: '',
  type: '',
  status: '',
};

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

export function TemporaryResidencePage() {
  const { user } = useAuth();
  const canManage = user?.role === ROLES.ADMIN || user?.role === ROLES.STAFF;

  const [records, setRecords] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalState, setModalState] = useState({ isOpen: false, mode: 'create', record: null });
  const requestIdRef = useRef(0);

  const loadRecords = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await residentService.getTemporaryResidences({
        ...filters,
        page,
        limit: 20,
      });
      if (requestId !== requestIdRef.current) return;
      setRecords(Array.isArray(res.data) ? res.data : []);
      if (res.meta) {
        setMeta(res.meta);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(
        err?.response?.data?.error?.message || 'Không thể tải danh sách tạm trú / tạm vắng.'
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [filters, page]);

  useEffect(() => {
    void loadRecords();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadRecords]);

  const handleFilterChange = (field, value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setPage(1);
    setFilters(INITIAL_FILTERS);
  };

  const openModal = (mode, record = null) => {
    setModalState({ isOpen: true, mode, record });
  };

  const closeModal = () => {
    setModalState((prev) => ({ ...prev, isOpen: false }));
  };

  const handleModalSuccess = async (actionMode) => {
    const messages = {
      create: 'Đã đăng ký khai báo tạm trú / tạm vắng thành công.',
      renew: 'Đã gia hạn thời gian khai báo thành công.',
      status: 'Đã cập nhật trạng thái kết thúc khai báo.',
    };
    setNotice(messages[actionMode] || 'Thao tác thành công.');
    await loadRecords();
  };

  const totalPages = Math.max(1, meta.totalPages || 1);
  const tableColSpan = canManage ? 8 : 7;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-blue-600" />
            <span>Quản lý Tạm trú / Tạm vắng</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi khai báo tạm trú, tạm vắng của cư dân ({meta.total || records.length} hồ sơ)
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => openModal('create')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Đăng ký khai báo</span>
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Tìm khai báo"
            placeholder="Tìm tên nhân khẩu, mã căn hộ..."
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <select
          aria-label="Lọc loại khai báo"
          value={filters.type}
          onChange={(e) => handleFilterChange('type', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả loại khai báo</option>
          {Object.entries(TYPE_META).map(([key, item]) => (
            <option key={key} value={key}>
              {item.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc trạng thái khai báo"
          value={filters.status}
          onChange={(e) => handleFilterChange('status', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả trạng thái</option>
          {Object.entries(STATUS_META).map(([key, item]) => (
            <option key={key} value={key}>
              {item.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleResetFilters}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Đặt lại</span>
        </button>
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-3">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadRecords()}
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
                <th className="px-4 py-3 font-semibold">Nhân khẩu</th>
                <th className="px-4 py-3 font-semibold">Căn hộ / Hộ khẩu</th>
                <th className="px-4 py-3 font-semibold">Loại</th>
                <th className="px-4 py-3 font-semibold">Thời hạn</th>
                <th className="px-4 py-3 font-semibold">Địa chỉ</th>
                <th className="px-4 py-3 font-semibold">Lý do</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                {canManage && <th className="px-4 py-3 font-semibold text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={tableColSpan} className="px-4 py-8 text-center text-slate-500">
                    Đang tải danh sách tạm trú / tạm vắng...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={tableColSpan} className="px-4 py-8 text-center text-slate-500">
                    Không tìm thấy hồ sơ tạm trú / tạm vắng nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                records.map((item) => {
                  const typeMeta = TYPE_META[item.type] || {
                    label: item.type,
                    className: 'bg-slate-100 text-slate-600 border-slate-200',
                  };
                  const statusMeta = STATUS_META[item.status] || {
                    label: item.status,
                    className: 'bg-slate-100 text-slate-600 border-slate-200',
                  };

                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <div>{item.resident?.fullName || '—'}</div>
                        {item.resident?.cccd && (
                          <div className="text-xs text-slate-500">{item.resident.cccd}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div className="font-medium">{item.resident?.apartmentCode || '—'}</div>
                        {item.resident?.householdCode && (
                          <div className="text-xs text-slate-500">
                            {item.resident.householdCode}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${typeMeta.className}`}
                        >
                          {typeMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        <div>Từ: {formatDate(item.startDate)}</div>
                        <div className="text-xs text-slate-500">
                          Đến: {item.endDate ? formatDate(item.endDate) : 'Chưa xác định'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{item.address || '—'}</td>
                      <td className="px-4 py-3 text-slate-600">{item.reason || '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          {item.status === 'ACTIVE' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`Gia hạn ${item.resident?.fullName || item.id}`}
                                onClick={() => openModal('renew', item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 rounded-md hover:bg-blue-100 cursor-pointer"
                              >
                                <CalendarClock className="h-3.5 w-3.5" />
                                <span>Gia hạn</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Kết thúc ${item.resident?.fullName || item.id}`}
                                onClick={() => openModal('status', item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded-md hover:bg-red-100 cursor-pointer"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Kết thúc</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Đã kết thúc</span>
                          )}
                        </td>
                      )}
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

      <TemporaryResidenceModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        record={modalState.record}
        onClose={closeModal}
        onSuccess={handleModalSuccess}
      />
    </div>
  );
}
