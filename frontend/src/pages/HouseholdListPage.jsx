import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Home, Plus, RotateCcw, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../config/navigation';
import { fetchAllApartments, residentService } from '../services/residentService';
import { getTodayInVietnam } from '../utils/date';

const HOUSEHOLD_STATUS_META = {
  ACTIVE: { label: 'Đang cư trú', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  MOVED_OUT: { label: 'Đã chuyển đi', className: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const INITIAL_FILTERS = {
  search: '',
  floor: '',
  status: '',
};

function createInitialForm() {
  return {
    householdCode: '',
    apartmentId: '',
    moveInDate: getTodayInVietnam(),
    headFullName: '',
    headCccd: '',
    headDateOfBirth: '',
    headGender: 'MALE',
    headPhone: '',
  };
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

export function HouseholdListPage() {
  const { user } = useAuth();
  const canCreate = user?.role === ROLES.ADMIN || user?.role === ROLES.STAFF;

  const [households, setHouseholds] = useState([]);
  const [apartments, setApartments] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(createInitialForm);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const requestIdRef = useRef(0);

  const loadHouseholds = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await residentService.getHouseholds({
        ...filters,
        page,
        limit: 20,
      });
      if (requestId !== requestIdRef.current) return;
      setHouseholds(Array.isArray(res.data) ? res.data : []);
      if (res.meta) {
        setMeta(res.meta);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách hộ khẩu.');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [filters, page]);

  useEffect(() => {
    void loadHouseholds();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadHouseholds]);

  const openCreateModal = async () => {
    setForm(createInitialForm());
    setFormError('');
    setModalOpen(true);

    if (apartments.length === 0) {
      try {
        const items = await fetchAllApartments();
        setApartments(items);
      } catch {
        // Ignore dropdown preload failure; user still sees form validation if empty.
      }
    }
  };

  const handleFilterChange = (field, value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const code = form.householdCode.trim().toUpperCase();
    if (!code) {
      setFormError('Mã hộ khẩu không được để trống.');
      return;
    }
    if (!form.apartmentId) {
      setFormError('Vui lòng chọn căn hộ.');
      return;
    }
    if (!form.moveInDate) {
      setFormError('Vui lòng chọn ngày chuyển đến.');
      return;
    }
    if (!form.headFullName.trim() || !form.headDateOfBirth) {
      setFormError('Vui lòng nhập họ tên và ngày sinh chủ hộ.');
      return;
    }
    if (form.headCccd.trim() && !/^\d{9,12}$/.test(form.headCccd.trim())) {
      setFormError('CCCD chủ hộ phải gồm từ 9 đến 12 chữ số.');
      return;
    }

    setSubmitting(true);
    try {
      await residentService.createHousehold({
        householdCode: code,
        apartmentId: form.apartmentId,
        status: 'ACTIVE',
        moveInDate: form.moveInDate,
        headResident: {
          fullName: form.headFullName.trim(),
          cccd: form.headCccd.trim() || null,
          dateOfBirth: form.headDateOfBirth,
          gender: form.headGender,
          phone: form.headPhone.trim() || null,
          relationshipToHead: 'Chủ hộ',
          residencyStatus: 'PERMANENT',
        },
      });
      setModalOpen(false);
      setPage(1);
      await loadHouseholds();
    } catch (err) {
      setFormError(err?.response?.data?.error?.message || 'Không thể tạo hộ khẩu mới.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalPages = Math.max(1, meta.totalPages || 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Home className="h-6 w-6 text-blue-600" />
            <span>Quản lý Hộ khẩu</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Danh sách hộ gia đình cư trú tại chung cư BlueMoon ({meta.total || households.length} hộ)
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => void openCreateModal()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm hộ khẩu</span>
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Tìm hộ khẩu"
            placeholder="Tìm mã hộ, căn hộ, chủ hộ..."
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <select
          aria-label="Lọc theo tầng"
          value={filters.floor}
          onChange={(e) => handleFilterChange('floor', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả tầng (1–30)</option>
          {Array.from({ length: 30 }, (_, idx) => idx + 1).map((floorNum) => (
            <option key={floorNum} value={String(floorNum)}>
              Tầng {floorNum}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo trạng thái hộ"
          value={filters.status}
          onChange={(e) => handleFilterChange('status', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="ACTIVE">Đang cư trú</option>
          <option value="MOVED_OUT">Đã chuyển đi</option>
        </select>

        <button
          type="button"
          onClick={() => {
            setPage(1);
            setFilters(INITIAL_FILTERS);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Đặt lại</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadHouseholds()}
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
                <th className="px-4 py-3 font-semibold">Mã hộ khẩu</th>
                <th className="px-4 py-3 font-semibold">Căn hộ</th>
                <th className="px-4 py-3 font-semibold">Chủ hộ</th>
                <th className="px-4 py-3 font-semibold text-center">Nhân khẩu</th>
                <th className="px-4 py-3 font-semibold">Ngày chuyển đến</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Đang tải danh sách hộ khẩu...
                  </td>
                </tr>
              ) : households.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Không tìm thấy hộ khẩu nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                households.map((item) => {
                  const statusMeta = HOUSEHOLD_STATUS_META[item.status] || {
                    label: item.status,
                    className: 'bg-slate-100 text-slate-600 border-slate-200',
                  };
                  const memberCount = item.memberCount ?? item._count?.residents ?? 0;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-blue-600">
                        <Link to={`/households/${item.id}`} className="hover:underline">
                          {item.householdCode}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {item.apartment ? `${item.apartment.code} (Tầng ${item.apartment.floor})` : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-800">
                        <div>{item.headResident?.fullName || 'Chưa gán chủ hộ'}</div>
                        {item.headResident?.phone && (
                          <div className="text-xs text-slate-500">{item.headResident.phone}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center font-medium text-slate-700">
                        {memberCount}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(item.moveInDate)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/households/${item.id}`}
                          className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium"
                        >
                          <Eye className="h-4 w-4" />
                          <span>Chi tiết</span>
                        </Link>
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-lg max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Thêm hộ khẩu mới</h2>
              <button
                type="button"
                aria-label="Đóng hộp thoại"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="hh-code" className="block text-sm font-medium text-slate-700 mb-1">
                    Mã hộ khẩu
                  </label>
                  <input
                    id="hh-code"
                    type="text"
                    required
                    placeholder="VD: HK-601"
                    value={form.householdCode}
                    onChange={(e) => setForm((prev) => ({ ...prev, householdCode: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="hh-apartment"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Căn hộ
                  </label>
                  <select
                    id="hh-apartment"
                    required
                    value={form.apartmentId}
                    onChange={(e) => setForm((prev) => ({ ...prev, apartmentId: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Chọn căn hộ...</option>
                    {apartments.map((apt) => (
                      <option key={apt.id} value={apt.id}>
                        {apt.code} — Tầng {apt.floor} ({apt.areaSqm} m²)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="hh-move-in" className="block text-sm font-medium text-slate-700 mb-1">
                  Ngày chuyển đến
                </label>
                <input
                  id="hh-move-in"
                  type="date"
                  required
                  value={form.moveInDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, moveInDate: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="border-t border-slate-200 pt-3 space-y-3">
                <p className="text-sm font-semibold text-slate-800">Thông tin chủ hộ ban đầu</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="head-name"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Họ tên chủ hộ
                    </label>
                    <input
                      id="head-name"
                      type="text"
                      required
                      value={form.headFullName}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, headFullName: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="head-dob"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Ngày sinh
                    </label>
                    <input
                      id="head-dob"
                      type="date"
                      required
                      value={form.headDateOfBirth}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, headDateOfBirth: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="head-gender"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Giới tính
                    </label>
                    <select
                      id="head-gender"
                      value={form.headGender}
                      onChange={(e) => setForm((prev) => ({ ...prev, headGender: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="MALE">Nam</option>
                      <option value="FEMALE">Nữ</option>
                      <option value="OTHER">Khác</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="head-cccd"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      CCCD (tùy chọn)
                    </label>
                    <input
                      id="head-cccd"
                      type="text"
                      placeholder="12 chữ số"
                      value={form.headCccd}
                      onChange={(e) => setForm((prev) => ({ ...prev, headCccd: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="head-phone"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Số điện thoại
                    </label>
                    <input
                      id="head-phone"
                      type="text"
                      placeholder="09..."
                      value={form.headPhone}
                      onChange={(e) => setForm((prev) => ({ ...prev, headPhone: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Đang lưu...' : 'Lưu hộ khẩu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
