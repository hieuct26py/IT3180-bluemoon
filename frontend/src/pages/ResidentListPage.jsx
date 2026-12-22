import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, RotateCcw, Search, UserMinus, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../config/navigation';
import { residentService } from '../services/residentService';
import { ResidentFormModal } from '../components/residents/ResidentFormModal';

const RESIDENCY_STATUS_META = {
  PERMANENT: {
    label: 'Thường trú',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  TEMPORARY_RESIDENT: {
    label: 'Tạm trú',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  TEMPORARY_ABSENT: {
    label: 'Tạm vắng',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  MOVED_OUT: {
    label: 'Đã chuyển đi',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

const GENDER_LABELS = {
  MALE: 'Nam',
  FEMALE: 'Nữ',
  OTHER: 'Khác',
};

const INITIAL_FILTERS = {
  search: '',
  residencyStatus: '',
  isActive: 'true',
};

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

export function ResidentListPage() {
  const { user } = useAuth();
  const canManage = user?.role === ROLES.ADMIN || user?.role === ROLES.STAFF;

  const [residents, setResidents] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalState, setModalState] = useState({ isOpen: false, mode: 'create', resident: null });
  const requestIdRef = useRef(0);

  const loadResidents = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await residentService.getResidents({
        ...filters,
        page,
        limit: 20,
      });
      if (requestId !== requestIdRef.current) return;
      setResidents(Array.isArray(res.data) ? res.data : []);
      if (res.meta) {
        setMeta(res.meta);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách nhân khẩu.');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [filters, page]);

  useEffect(() => {
    void loadResidents();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadResidents]);

  const handleFilterChange = (field, value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setPage(1);
    setFilters(INITIAL_FILTERS);
  };

  const openModal = (mode, resident = null) => {
    setModalState({ isOpen: true, mode, resident });
  };

  const closeModal = () => {
    setModalState((prev) => ({ ...prev, isOpen: false }));
  };

  const handleModalSuccess = async (actionMode) => {
    const messages = {
      create: 'Đã thêm nhân khẩu mới thành công.',
      edit: 'Đã cập nhật thông tin nhân khẩu.',
      delete: 'Đã ghi nhận biến động chuyển đi / khai tử.',
    };
    setNotice(messages[actionMode] || 'Thao tác thành công.');
    await loadResidents();
  };

  const totalPages = Math.max(1, meta.totalPages || 1);
  const tableColSpan = canManage ? 8 : 7;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-6 w-6 text-blue-600" />
            <span>Quản lý Nhân khẩu</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Danh sách cư dân chung cư BlueMoon ({meta.total || residents.length} nhân khẩu)
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => openModal('create')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm nhân khẩu</span>
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Tìm nhân khẩu"
            placeholder="Tìm họ tên, CCCD, SĐT..."
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <select
          aria-label="Lọc tình trạng cư trú"
          value={filters.residencyStatus}
          onChange={(e) => handleFilterChange('residencyStatus', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả tình trạng cư trú</option>
          {Object.entries(RESIDENCY_STATUS_META).map(([key, item]) => (
            <option key={key} value={key}>
              {item.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc trạng thái hồ sơ"
          value={filters.isActive}
          onChange={(e) => handleFilterChange('isActive', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="true">Đang hoạt động</option>
          <option value="false">Đã chuyển đi / Không hoạt động</option>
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
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadResidents()}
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
                <th className="px-4 py-3 font-semibold">Họ và tên</th>
                <th className="px-4 py-3 font-semibold">CCCD</th>
                <th className="px-4 py-3 font-semibold">Ngày sinh</th>
                <th className="px-4 py-3 font-semibold">Giới tính</th>
                <th className="px-4 py-3 font-semibold">Hộ khẩu / Căn hộ</th>
                <th className="px-4 py-3 font-semibold">Quan hệ</th>
                <th className="px-4 py-3 font-semibold">Cư trú</th>
                {canManage && <th className="px-4 py-3 font-semibold text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={tableColSpan} className="px-4 py-8 text-center text-slate-500">
                    Đang tải danh sách nhân khẩu...
                  </td>
                </tr>
              ) : residents.length === 0 ? (
                <tr>
                  <td colSpan={tableColSpan} className="px-4 py-8 text-center text-slate-500">
                    Không tìm thấy nhân khẩu nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                residents.map((resident) => {
                  const statusMeta = RESIDENCY_STATUS_META[resident.residencyStatus] || {
                    label: resident.residencyStatus,
                    className: 'bg-slate-100 text-slate-600 border-slate-200',
                  };
                  const householdId = resident.household?.id || resident.householdId;

                  return (
                    <tr key={resident.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{resident.fullName}</span>
                          {resident.isHead && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
                              Chủ hộ
                            </span>
                          )}
                        </div>
                        {resident.phone && (
                          <div className="text-xs text-slate-500">{resident.phone}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{resident.cccd || '—'}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(resident.dateOfBirth)}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {GENDER_LABELS[resident.gender] || resident.gender}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {householdId ? (
                          <Link
                            to={`/households/${householdId}`}
                            className="text-blue-600 font-medium hover:underline"
                          >
                            {resident.household?.householdCode || householdId}
                            {resident.household?.apartmentCode
                              ? ` (${resident.household.apartmentCode})`
                              : ''}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {resident.relationshipToHead || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          {resident.isActive === false ? (
                            <span className="text-xs text-slate-400">Không hoạt động</span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`Sửa ${resident.fullName}`}
                                onClick={() => openModal('edit', resident)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Sửa</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Chuyển đi ${resident.fullName}`}
                                onClick={() => openModal('delete', resident)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded-md hover:bg-red-100 cursor-pointer"
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                                <span>Chuyển đi</span>
                              </button>
                            </div>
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

      <ResidentFormModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        resident={modalState.resident}
        onClose={closeModal}
        onSuccess={handleModalSuccess}
      />
    </div>
  );
}
