import { useCallback, useEffect, useRef, useState } from 'react';
import { Building, Plus, RotateCcw, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../config/navigation';
import { residentService } from '../services/residentService';

const APARTMENT_TYPE_LABELS = {
  KIOSK: 'Kiot (Tầng 1)',
  PODIUM: 'Tầng đế',
  RESIDENTIAL: 'Căn hộ ở',
  PENTHOUSE: 'Penthouse',
};

const APARTMENT_STATUS_META = {
  OCCUPIED: { label: 'Đang ở', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  VACANT: { label: 'Còn trống', className: 'bg-slate-100 text-slate-700 border-slate-200' },
};

const INITIAL_FILTERS = {
  search: '',
  floor: '',
  type: '',
  status: '',
};

const INITIAL_FORM = {
  code: '',
  floor: '1',
  areaSqm: '',
  type: 'RESIDENTIAL',
  status: 'VACANT',
};

export function ApartmentListPage() {
  const { user } = useAuth();
  const canCreate = user?.role === ROLES.ADMIN || user?.role === ROLES.STAFF;

  const [apartments, setApartments] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const requestIdRef = useRef(0);

  const loadApartments = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await residentService.getApartments({
        ...filters,
        page,
        limit: 20,
      });
      if (requestId !== requestIdRef.current) return;
      setApartments(Array.isArray(res.data) ? res.data : []);
      if (res.meta) {
        setMeta(res.meta);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách căn hộ.');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [filters, page]);

  useEffect(() => {
    void loadApartments();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadApartments]);

  const handleFilterChange = (field, value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setPage(1);
    setFilters(INITIAL_FILTERS);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const trimmedCode = form.code.trim().toUpperCase();
    const floorNum = Number(form.floor);
    const areaNum = Number(form.areaSqm);

    if (!trimmedCode) {
      setFormError('Mã căn hộ không được để trống.');
      return;
    }
    if (!Number.isInteger(floorNum) || floorNum < 1 || floorNum > 30) {
      setFormError('Số tầng phải là số nguyên từ 1 đến 30.');
      return;
    }
    if (!Number.isFinite(areaNum) || areaNum <= 0 || areaNum > 2000) {
      setFormError('Diện tích phải lớn hơn 0 và tối đa 2000 m².');
      return;
    }

    setSubmitting(true);
    try {
      await residentService.createApartment({
        code: trimmedCode,
        floor: floorNum,
        areaSqm: areaNum,
        type: form.type,
        status: form.status,
      });
      setModalOpen(false);
      setForm(INITIAL_FORM);
      setPage(1);
      await loadApartments();
    } catch (err) {
      setFormError(err?.response?.data?.error?.message || 'Không thể tạo căn hộ mới.');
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
            <Building className="h-6 w-6 text-blue-600" />
            <span>Quản lý Căn hộ</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Danh mục căn hộ 30 tầng chung cư BlueMoon ({meta.total || apartments.length} căn hộ)
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setForm(INITIAL_FORM);
              setFormError('');
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm căn hộ</span>
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Tìm mã căn hộ"
            placeholder="Tìm mã căn (VD: 601)..."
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
          aria-label="Lọc theo loại căn hộ"
          value={filters.type}
          onChange={(e) => handleFilterChange('type', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả loại căn</option>
          {Object.entries(APARTMENT_TYPE_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo trạng thái"
          value={filters.status}
          onChange={(e) => handleFilterChange('status', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="OCCUPIED">Đang ở</option>
          <option value="VACANT">Còn trống</option>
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

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadApartments()}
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
                <th className="px-4 py-3 font-semibold">Mã căn hộ</th>
                <th className="px-4 py-3 font-semibold">Tầng</th>
                <th className="px-4 py-3 font-semibold">Loại căn hộ</th>
                <th className="px-4 py-3 font-semibold text-right">Diện tích (m²)</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Đang tải danh sách căn hộ...
                  </td>
                </tr>
              ) : apartments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Không tìm thấy căn hộ nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                apartments.map((apt) => {
                  const statusMeta = APARTMENT_STATUS_META[apt.status] || {
                    label: apt.status,
                    className: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  return (
                    <tr key={apt.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">{apt.code}</td>
                      <td className="px-4 py-3 text-slate-600">Tầng {apt.floor}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {APARTMENT_TYPE_LABELS[apt.type] || apt.type}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-800">
                        {Number(apt.areaSqm).toLocaleString('vi-VN')} m²
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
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
          <div className="bg-white rounded-xl border border-slate-200 shadow-lg max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Thêm căn hộ mới</h2>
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
              <div>
                <label htmlFor="apt-code" className="block text-sm font-medium text-slate-700 mb-1">
                  Mã căn hộ
                </label>
                <input
                  id="apt-code"
                  type="text"
                  required
                  placeholder="VD: 1205 hoặc K102"
                  value={form.code}
                  onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="apt-floor" className="block text-sm font-medium text-slate-700 mb-1">
                    Tầng (1–30)
                  </label>
                  <input
                    id="apt-floor"
                    type="number"
                    min={1}
                    max={30}
                    required
                    value={form.floor}
                    onChange={(e) => setForm((prev) => ({ ...prev, floor: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label htmlFor="apt-area" className="block text-sm font-medium text-slate-700 mb-1">
                    Diện tích (m²)
                  </label>
                  <input
                    id="apt-area"
                    type="number"
                    step="0.1"
                    min={1}
                    max={2000}
                    required
                    placeholder="75.5"
                    value={form.areaSqm}
                    onChange={(e) => setForm((prev) => ({ ...prev, areaSqm: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="apt-type" className="block text-sm font-medium text-slate-700 mb-1">
                    Loại căn hộ
                  </label>
                  <select
                    id="apt-type"
                    value={form.type}
                    onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {Object.entries(APARTMENT_TYPE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="apt-status" className="block text-sm font-medium text-slate-700 mb-1">
                    Trạng thái ban đầu
                  </label>
                  <select
                    id="apt-status"
                    value={form.status}
                    onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="VACANT">Còn trống</option>
                    <option value="OCCUPIED">Đang ở</option>
                  </select>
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
                  {submitting ? 'Đang lưu...' : 'Lưu căn hộ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
