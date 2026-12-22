import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Bike, Car, Eye, Pencil, Plus, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../config/navigation';
import { fetchAllHouseholds } from '../services/residentService';
import { fetchActiveParkingRates, v2Service } from '../services/v2Service';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { VehicleFormModal } from '../components/v2/VehicleFormModal';

const VEHICLE_TYPE_META = {
  MOTORBIKE: {
    label: 'Xe máy',
    icon: Bike,
    tone: 'info',
  },
  CAR: {
    label: 'Ô tô',
    icon: Car,
    tone: 'warning',
  },
};

const VEHICLE_STATUS_META = {
  active: {
    label: 'Đang gửi',
    tone: 'success',
  },
  inactive: {
    label: 'Đã ngừng gửi',
    tone: 'neutral',
  },
};

const INITIAL_FILTERS = {
  householdId: '',
  licensePlate: '',
  vehicleType: '',
  isActive: '',
};

function formatHouseholdOptionLabel(household) {
  if (!household) return '—';
  const apartmentCode = household.apartment?.code || household.apartmentCode;
  const headName = household.headResident?.fullName;
  const base = apartmentCode
    ? `${household.householdCode || household.id} (${apartmentCode})`
    : household.householdCode || household.id;
  return headName ? `${base} - ${headName}` : base;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

function formatCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return `${num.toLocaleString('vi-VN')} đ`;
}

function hasActiveFilters(filters) {
  return Boolean(
    filters.householdId || filters.licensePlate || filters.vehicleType || filters.isActive
  );
}

export function VehicleManagementPage() {
  const { user } = useAuth();
  const canManage = user?.role === ROLES.ADMIN || user?.role === ROLES.STAFF;

  const [vehicles, setVehicles] = useState([]);
  const [households, setHouseholds] = useState([]);
  const [householdsLoading, setHouseholdsLoading] = useState(true);
  const [householdsError, setHouseholdsError] = useState('');
  const [parkingRates, setParkingRates] = useState({ MOTORBIKE: null, CAR: null });
  const [ratesLoading, setRatesLoading] = useState(true);
  const [ratesLoaded, setRatesLoaded] = useState(false);
  const [ratesError, setRatesError] = useState('');
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalState, setModalState] = useState({
    isOpen: false,
    mode: 'create',
    vehicle: null,
  });
  const requestIdRef = useRef(0);
  const householdsRequestIdRef = useRef(0);
  const ratesRequestIdRef = useRef(0);

  const loadHouseholds = useCallback(async () => {
    const requestId = ++householdsRequestIdRef.current;
    setHouseholdsLoading(true);
    setHouseholdsError('');
    try {
      const list = await fetchAllHouseholds({}, {
        isCancelled: () => requestId !== householdsRequestIdRef.current,
      });
      if (requestId !== householdsRequestIdRef.current) return;
      setHouseholds(list);
    } catch (err) {
      if (requestId !== householdsRequestIdRef.current) return;
      setHouseholds([]);
      setHouseholdsError(
        err?.response?.data?.error?.message || 'Không thể tải danh sách hộ khẩu để lọc.'
      );
    } finally {
      if (requestId === householdsRequestIdRef.current) {
        setHouseholdsLoading(false);
      }
    }
  }, []);

  const loadParkingRates = useCallback(async () => {
    const requestId = ++ratesRequestIdRef.current;
    setRatesLoading(true);
    setRatesError('');
    try {
      const nextRates = await fetchActiveParkingRates({
        isCancelled: () => requestId !== ratesRequestIdRef.current,
      });
      if (requestId !== ratesRequestIdRef.current) return;
      setParkingRates(nextRates);
      setRatesLoaded(true);
    } catch (err) {
      if (requestId !== ratesRequestIdRef.current) return;
      setParkingRates({ MOTORBIKE: null, CAR: null });
      setRatesLoaded(false);
      setRatesError(
        err?.response?.data?.error?.message || 'Không thể tải đơn giá gửi xe hiện hành.'
      );
    } finally {
      if (requestId === ratesRequestIdRef.current) {
        setRatesLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadHouseholds();
    return () => {
      householdsRequestIdRef.current += 1;
    };
  }, [loadHouseholds]);

  useEffect(() => {
    void loadParkingRates();
    return () => {
      ratesRequestIdRef.current += 1;
    };
  }, [loadParkingRates]);

  const loadVehicles = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    try {
      const query = {
        licensePlate: filters.licensePlate,
        vehicleType: filters.vehicleType,
        isActive: filters.isActive,
        ...(filters.householdId ? { householdId: filters.householdId } : {}),
        page,
        limit: 20,
      };
      const res = await v2Service.getVehicles(query);
      if (requestId !== requestIdRef.current) return;

      const list = Array.isArray(res?.data) ? res.data : [];
      setVehicles(list);
      setMeta(res?.meta || { total: list.length, page, limit: 20, totalPages: 1 });
      setHasLoaded(true);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setVehicles([]);
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách phương tiện.');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [filters, page]);

  useEffect(() => {
    void loadVehicles();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadVehicles]);

  const handleFilterChange = (field, value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setPage(1);
    setFilters(INITIAL_FILTERS);
  };

  const openModal = (mode, vehicle = null) => {
    setModalState({ isOpen: true, mode, vehicle });
  };

  const closeModal = () => {
    setModalState((prev) => ({ ...prev, isOpen: false }));
  };

  const handleModalSuccess = async (actionMode) => {
    const messages = {
      create: 'Đã đăng ký phương tiện gửi xe mới.',
      edit: 'Đã cập nhật thông tin phương tiện.',
      unregister: 'Đã ghi nhận ngừng gửi phương tiện.',
    };
    setNotice(messages[actionMode] || 'Thao tác phương tiện thành công.');
    await loadVehicles();
  };

  const totalPages = Math.max(1, Number(meta?.totalPages) || 1);
  const filtered = hasActiveFilters(filters);
  const tableColSpan = canManage ? 8 : 7;
  const activeParkingRates = ratesLoaded && !ratesError ? parkingRates : null;
  const rateBannerParts = [];
  if (activeParkingRates?.MOTORBIKE !== null && activeParkingRates?.MOTORBIKE !== undefined) {
    rateBannerParts.push(`Xe máy ${formatCurrency(activeParkingRates.MOTORBIKE)}/tháng`);
  }
  if (activeParkingRates?.CAR !== null && activeParkingRates?.CAR !== undefined) {
    rateBannerParts.push(`Ô tô ${formatCurrency(activeParkingRates.CAR)}/tháng`);
  }

  const handleRefreshAll = () => {
    void loadVehicles();
    void loadHouseholds();
    void loadParkingRates();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Car className="h-6 w-6 text-blue-600" />
            <span>Quản lý Phương tiện gửi xe</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {hasLoaded && !error
              ? `Danh sách xe máy, ô tô đăng ký gửi theo hộ (${meta.total ?? vehicles.length} phương tiện)`
              : 'Theo dõi xe máy, ô tô đăng ký gửi theo hộ gia đình và lịch sử ngừng gửi.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!canManage && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
              <Eye className="h-3.5 w-3.5" />
              <span>Chế độ chỉ xem</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading || householdsLoading || ratesLoading ? 'animate-spin' : ''}`}
            />
            <span>Làm mới</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => openModal('create')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Đăng ký xe</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-blue-50/70 border border-blue-200 text-blue-900 px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-2">
        <span>
          {rateBannerParts.length > 0 ? (
            <>
              Đơn giá gửi xe hiện hành:{' '}
              {rateBannerParts.map((part, idx) => (
                <span key={part}>
                  {idx > 0 && ' • '}
                  <strong>{part}</strong>
                </span>
              ))}{' '}
              (chỉ tính các xe đang gửi).
            </>
          ) : (
            'Đơn giá gửi xe áp dụng theo cấu hình phí hiện hành (chỉ tính các xe đang gửi).'
          )}
        </span>
        {ratesError && (
          <button
            type="button"
            onClick={() => void loadParkingRates()}
            className="text-xs font-semibold underline cursor-pointer shrink-0 text-blue-900"
          >
            Tải lại đơn giá
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Tìm biển số xe"
              placeholder="Tìm biển số (VD: 29A-123.45)..."
              value={filters.licensePlate}
              onChange={(e) => handleFilterChange('licensePlate', e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            aria-label="Lọc theo hộ khẩu"
            value={filters.householdId}
            onChange={(e) => handleFilterChange('householdId', e.target.value)}
            disabled={householdsLoading && households.length === 0}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50"
          >
            <option value="">
              {householdsLoading && households.length === 0
                ? 'Đang tải hộ khẩu...'
                : 'Tất cả hộ khẩu'}
            </option>
            {households.map((hh) => (
              <option key={hh.id} value={hh.id}>
                {formatHouseholdOptionLabel(hh)}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo loại xe"
            value={filters.vehicleType}
            onChange={(e) => handleFilterChange('vehicleType', e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Tất cả loại xe</option>
            <option value="MOTORBIKE">Xe máy</option>
            <option value="CAR">Ô tô</option>
          </select>

          <select
            aria-label="Lọc theo trạng thái gửi xe"
            value={filters.isActive}
            onChange={(e) => handleFilterChange('isActive', e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="true">Đang gửi</option>
            <option value="false">Đã ngừng gửi</option>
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

        {householdsError && (
          <div
            role="alert"
            className="bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 rounded-lg text-xs flex flex-wrap items-center justify-between gap-2"
          >
            <span>{householdsError}</span>
            <button
              type="button"
              onClick={() => void loadHouseholds()}
              disabled={householdsLoading}
              className="font-semibold underline cursor-pointer shrink-0 disabled:opacity-60"
            >
              Thử lại
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-4"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-4"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadVehicles()}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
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
                <th className="px-4 py-3 font-semibold">Biển số xe</th>
                <th className="px-4 py-3 font-semibold">Loại xe</th>
                <th className="px-4 py-3 font-semibold">Hộ khẩu / Căn hộ</th>
                <th className="px-4 py-3 font-semibold text-right">Đơn giá tháng</th>
                <th className="px-4 py-3 font-semibold">Ngày đăng ký</th>
                <th className="px-4 py-3 font-semibold">Ngày ngừng gửi</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                {canManage && <th className="px-4 py-3 font-semibold text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={tableColSpan} className="px-4 py-8 text-center text-slate-500">
                    Đang tải danh sách phương tiện...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={tableColSpan} className="px-4 py-8 text-center text-slate-500">
                    Không thể hiển thị dữ liệu phương tiện do lỗi kết nối.
                  </td>
                </tr>
              ) : vehicles.length === 0 ? (
                <tr>
                  <td colSpan={tableColSpan} className="p-0">
                    <EmptyState
                      title={
                        filtered
                          ? 'Không tìm thấy phương tiện phù hợp bộ lọc'
                          : 'Chưa có phương tiện nào được đăng ký'
                      }
                      description={
                        filtered
                          ? 'Hãy thử điều chỉnh biển số, loại xe hoặc trạng thái gửi xe.'
                          : 'Danh sách phương tiện gửi xe sẽ hiển thị tại đây khi hộ khẩu đăng ký xe.'
                      }
                      action={
                        filtered ? (
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="mt-1 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100 cursor-pointer"
                          >
                            Xóa bộ lọc
                          </button>
                        ) : null
                      }
                    />
                  </td>
                </tr>
              ) : (
                vehicles.map((vehicle) => {
                  const typeMeta = VEHICLE_TYPE_META[vehicle.vehicleType] || {
                    label: vehicle.vehicleType || 'Khác',
                    icon: Car,
                    tone: 'neutral',
                  };
                  const monthlyFee = activeParkingRates?.[vehicle.vehicleType] ?? null;
                  const TypeIcon = typeMeta.icon;
                  const isActive = vehicle.isActive !== false;
                  const statusMeta = isActive
                    ? VEHICLE_STATUS_META.active
                    : VEHICLE_STATUS_META.inactive;
                  const householdId = vehicle.household?.id || vehicle.householdId;
                  const apartmentCode =
                    vehicle.household?.apartment?.code || vehicle.household?.apartmentCode;
                  const householdCode = vehicle.household?.householdCode;

                  return (
                    <tr key={vehicle.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                        {vehicle.licensePlate}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge tone={typeMeta.tone}>
                          <TypeIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{typeMeta.label}</span>
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {householdId ? (
                          <Link
                            to={`/households/${householdId}`}
                            className="text-blue-600 font-medium hover:underline"
                          >
                            {householdCode || householdId}
                            {apartmentCode ? ` (${apartmentCode})` : ''}
                          </Link>
                        ) : (
                          '—'
                        )}
                        {vehicle.household?.headResident?.fullName && (
                          <div className="text-xs text-slate-500">
                            {vehicle.household.headResident.fullName}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-800 tabular-nums whitespace-nowrap">
                        {monthlyFee !== null ? formatCurrency(monthlyFee) : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {formatDate(vehicle.registeredAt)}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {formatDate(vehicle.unregisteredAt)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {isActive ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`Sửa xe ${vehicle.licensePlate}`}
                                onClick={() => openModal('edit', vehicle)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Sửa</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Ngừng gửi xe ${vehicle.licensePlate}`}
                                onClick={() => openModal('unregister', vehicle)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded-md hover:bg-red-100 cursor-pointer"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                <span>Ngừng gửi</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Đã ngừng gửi</span>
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

        <div className="px-4 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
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

      <VehicleFormModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        vehicle={modalState.vehicle}
        parkingRates={activeParkingRates}
        onClose={closeModal}
        onSuccess={handleModalSuccess}
      />
    </div>
  );
}
