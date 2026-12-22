import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bike,
  Calculator,
  Calendar,
  Car,
  CheckCircle2,
  Lock,
  ParkingSquare,
  RefreshCw,
  Wallet,
  X,
} from 'lucide-react';
import { v2Service } from '../services/v2Service';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';

const MOTORBIKE_RATE = 70000;
const CAR_RATE = 1200000;

const PERIOD_STATUS_META = {
  OPEN: { label: 'Đang mở thu', tone: 'info' },
  CLOSED: { label: 'Đã chốt sổ', tone: 'neutral' },
};

function toNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function formatNumber(value) {
  return toNumber(value, 0).toLocaleString('vi-VN');
}

function formatCurrency(value) {
  return `${toNumber(value, 0).toLocaleString('vi-VN')} đ`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

function getPeriodLabel(period) {
  if (!period) return '';
  if (period.name && period.code && !period.name.includes(period.code)) {
    return `${period.name} (${period.code})`;
  }
  return period.name || period.code || period.id;
}

function getPeriodYearMonth(period) {
  if (!period) return null;
  const year = Number(period.year);
  const month = Number(period.month);
  if (Number.isInteger(year) && Number.isInteger(month) && month >= 1 && month <= 12) {
    return { year, month };
  }
  if (typeof period.code === 'string') {
    const match = /^(\d{4})-(\d{1,2})$/.exec(period.code.trim());
    if (match) {
      const parsedYear = Number(match[1]);
      const parsedMonth = Number(match[2]);
      if (parsedMonth >= 1 && parsedMonth <= 12) {
        return { year: parsedYear, month: parsedMonth };
      }
    }
  }
  return null;
}

function toDateOnly(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Khớp logic lọc của ParkingFeeStrategy.isVehicleBillableForPeriod và BillingPeriodService.calculateParkingFees.
 */
function isVehicleBillableForPeriod(vehicle, periodYearMonth) {
  if (!vehicle || !periodYearMonth) return false;
  if (vehicle.household?.status && vehicle.household.status !== 'ACTIVE') return false;

  const { year, month } = periodYearMonth;
  const periodStart = new Date(Date.UTC(year, month - 1, 1));
  const periodEnd = new Date(Date.UTC(year, month, 0));

  const registeredAt = toDateOnly(vehicle.registeredAt);
  const unregisteredAt = toDateOnly(vehicle.unregisteredAt);

  if (registeredAt && registeredAt > periodEnd) {
    return false;
  }

  if (unregisteredAt) {
    return unregisteredAt >= periodStart;
  }

  return vehicle.isActive !== false;
}

function SummaryKpiCard({ title, value, subtitle, icon: Icon, tone = 'slate' }) {
  const toneClasses = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  return (
    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{title}</p>
        <p className="text-xl font-bold text-slate-900 mt-1 break-words tabular-nums">{value}</p>
        {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
      </div>
      <div
        className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 ${
          toneClasses[tone] || toneClasses.slate
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
    </div>
  );
}

export function ParkingFeeSummaryPage() {
  const [billingPeriods, setBillingPeriods] = useState([]);
  const [periodsLoading, setPeriodsLoading] = useState(true);
  const [periodsError, setPeriodsError] = useState('');
  const [selectedPeriodId, setSelectedPeriodId] = useState('');

  const [activeVehicles, setActiveVehicles] = useState([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(true);
  const [vehiclesLoaded, setVehiclesLoaded] = useState(false);
  const [vehiclesError, setVehiclesError] = useState('');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [calcError, setCalcError] = useState('');
  const [calcSuccess, setCalcSuccess] = useState('');
  const [calcResult, setCalcResult] = useState(null);

  const periodsRequestIdRef = useRef(0);
  const vehiclesRequestIdRef = useRef(0);
  const calculatingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadBillingPeriods = useCallback(async () => {
    const requestId = ++periodsRequestIdRef.current;
    setPeriodsLoading(true);
    setPeriodsError('');
    try {
      const firstPage = await v2Service.getBillingPeriods({ page: 1, limit: 100 });
      if (requestId !== periodsRequestIdRef.current) return;

      const collected = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
      const totalPages = Math.max(1, Number(firstPage?.meta?.totalPages) || 1);

      for (let currentPage = 2; currentPage <= totalPages; currentPage += 1) {
        if (requestId !== periodsRequestIdRef.current) return;
        const nextPage = await v2Service.getBillingPeriods({ page: currentPage, limit: 100 });
        if (requestId !== periodsRequestIdRef.current) return;
        if (Array.isArray(nextPage?.data)) {
          collected.push(...nextPage.data);
        }
      }

      setBillingPeriods(collected);
      setSelectedPeriodId((prev) => {
        if (prev && collected.some((item) => item.id === prev)) {
          return prev;
        }
        const firstOpen = collected.find((item) => item.status === 'OPEN');
        return firstOpen?.id || collected[0]?.id || '';
      });
    } catch (err) {
      if (requestId !== periodsRequestIdRef.current) return;
      setPeriodsError(
        err?.response?.data?.error?.message || 'Không thể tải danh sách kỳ thu tháng.'
      );
    } finally {
      if (requestId === periodsRequestIdRef.current) {
        setPeriodsLoading(false);
      }
    }
  }, []);

  const loadActiveVehicles = useCallback(async () => {
    const requestId = ++vehiclesRequestIdRef.current;
    setVehiclesLoading(true);
    setVehiclesError('');
    try {
      const firstPage = await v2Service.getVehicles({ page: 1, limit: 100 });
      if (requestId !== vehiclesRequestIdRef.current) return;

      const collected = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
      const totalPages = Math.max(1, Number(firstPage?.meta?.totalPages) || 1);

      for (let currentPage = 2; currentPage <= totalPages; currentPage += 1) {
        if (requestId !== vehiclesRequestIdRef.current) return;
        const nextPage = await v2Service.getVehicles({
          page: currentPage,
          limit: 100,
        });
        if (requestId !== vehiclesRequestIdRef.current) return;
        if (Array.isArray(nextPage?.data)) {
          collected.push(...nextPage.data);
        }
      }

      setActiveVehicles(collected);
      setVehiclesLoaded(true);
    } catch (err) {
      if (requestId !== vehiclesRequestIdRef.current) return;
      setVehiclesError(
        err?.response?.data?.error?.message || 'Không thể tải thống kê phương tiện đang gửi.'
      );
    } finally {
      if (requestId === vehiclesRequestIdRef.current) {
        setVehiclesLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadBillingPeriods();
    return () => {
      periodsRequestIdRef.current += 1;
    };
  }, [loadBillingPeriods]);

  useEffect(() => {
    void loadActiveVehicles();
    return () => {
      vehiclesRequestIdRef.current += 1;
    };
  }, [loadActiveVehicles]);

  const handleRefreshAll = () => {
    void loadBillingPeriods();
    void loadActiveVehicles();
  };

  const selectedPeriod = useMemo(
    () => billingPeriods.find((period) => period.id === selectedPeriodId) || null,
    [billingPeriods, selectedPeriodId]
  );

  const isPeriodClosed = selectedPeriod?.status === 'CLOSED';
  const showVehicleMetrics = vehiclesLoaded && !vehiclesError;
  const periodYearMonth = useMemo(() => getPeriodYearMonth(selectedPeriod), [selectedPeriod]);
  const hasPeriodEstimate = Boolean(periodYearMonth);

  const currentActiveSummary = useMemo(() => {
    let motorbikeCount = 0;
    let carCount = 0;
    for (const vehicle of activeVehicles) {
      if (vehicle?.isActive === false) continue;
      if (vehicle?.vehicleType === 'MOTORBIKE') motorbikeCount += 1;
      else if (vehicle?.vehicleType === 'CAR') carCount += 1;
    }
    return {
      motorbikeCount,
      carCount,
      totalVehicles: motorbikeCount + carCount,
    };
  }, [activeVehicles]);

  const summary = useMemo(() => {
    let motorbikeCount = 0;
    let carCount = 0;
    const byHouseholdMap = new Map();

    const billableVehicles = hasPeriodEstimate
      ? activeVehicles.filter((vehicle) => isVehicleBillableForPeriod(vehicle, periodYearMonth))
      : [];

    for (const vehicle of billableVehicles) {
      const type = vehicle?.vehicleType;
      if (type === 'MOTORBIKE') motorbikeCount += 1;
      else if (type === 'CAR') carCount += 1;

      const householdId = vehicle?.household?.id || vehicle?.householdId || 'unknown';
      const current = byHouseholdMap.get(householdId) || {
        householdId: vehicle?.household?.id || vehicle?.householdId || '',
        householdCode: vehicle?.household?.householdCode || vehicle?.householdId || '—',
        apartmentCode:
          vehicle?.household?.apartment?.code || vehicle?.household?.apartmentCode || '',
        headName: vehicle?.household?.headResident?.fullName || '',
        motorbikeCount: 0,
        carCount: 0,
        estimatedAmount: 0,
      };

      if (type === 'MOTORBIKE') {
        current.motorbikeCount += 1;
        current.estimatedAmount += MOTORBIKE_RATE;
      } else if (type === 'CAR') {
        current.carCount += 1;
        current.estimatedAmount += CAR_RATE;
      }

      byHouseholdMap.set(householdId, current);
    }

    const motorbikeFee = motorbikeCount * MOTORBIKE_RATE;
    const carFee = carCount * CAR_RATE;

    return {
      motorbikeCount,
      carCount,
      totalVehicles: motorbikeCount + carCount,
      motorbikeFee,
      carFee,
      totalEstimatedFee: motorbikeFee + carFee,
      households: Array.from(byHouseholdMap.values()).sort((a, b) =>
        String(a.householdCode).localeCompare(String(b.householdCode))
      ),
    };
  }, [activeVehicles, hasPeriodEstimate, periodYearMonth]);

  const handlePeriodChange = (periodId) => {
    setSelectedPeriodId(periodId);
    setCalcError('');
    setCalcSuccess('');
    setCalcResult(null);
  };

  const openConfirmDialog = () => {
    if (!selectedPeriodId || isPeriodClosed || calculatingRef.current) return;
    setCalcError('');
    setConfirmOpen(true);
  };

  const closeConfirmDialog = () => {
    if (calculatingRef.current) return;
    setConfirmOpen(false);
    setCalcError('');
  };

  const handleConfirmCalculate = async () => {
    if (!selectedPeriodId || isPeriodClosed || calculatingRef.current) return;

    calculatingRef.current = true;
    setCalculating(true);
    setCalcError('');
    setCalcSuccess('');

    try {
      const res = await v2Service.calculateParkingFees(selectedPeriodId);
      if (!isMountedRef.current) return;
      const resultData = res?.data || null;
      setCalcResult(resultData);
      setConfirmOpen(false);
      const affected = resultData?.summary?.affectedInvoices;
      const periodLabel = getPeriodLabel(selectedPeriod);
      setCalcSuccess(
        affected !== undefined
          ? `Đã tính và gộp phí gửi xe vào ${formatNumber(affected)} hóa đơn cho ${periodLabel}.`
          : `Đã tính và gộp phí gửi xe vào hóa đơn cho ${periodLabel}.`
      );
    } catch (err) {
      if (!isMountedRef.current) return;
      setCalcError(
        err?.response?.data?.error?.message ||
          'Không thể tính phí gửi xe cho kỳ thu đã chọn. Vui lòng thử lại.'
      );
    } finally {
      calculatingRef.current = false;
      if (isMountedRef.current) {
        setCalculating(false);
      }
    }
  };

  const periodStatusMeta = selectedPeriod
    ? PERIOD_STATUS_META[selectedPeriod.status] || {
        label: selectedPeriod.status,
        tone: 'neutral',
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ParkingSquare className="h-6 w-6 text-blue-600" />
            <span>Tổng hợp Phí gửi xe</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Thống kê xe máy (70.000 đ/tháng), ô tô (1.200.000 đ/tháng) đang gửi và gộp phí vào kỳ
            thu tháng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={periodsLoading || vehiclesLoading}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 ${periodsLoading || vehiclesLoading ? 'animate-spin' : ''}`}
            />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            onClick={openConfirmDialog}
            disabled={!selectedPeriodId || isPeriodClosed || periodsLoading || calculating}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Calculator className="h-4 w-4" />
            <span>Tính phí gửi xe kỳ thu</span>
          </button>
        </div>
      </div>

      {periodsError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-4"
        >
          <span>{periodsError}</span>
          <button
            type="button"
            onClick={() => void loadBillingPeriods()}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Thử lại
          </button>
        </div>
      )}

      {vehiclesError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-4"
        >
          <span>{vehiclesError}</span>
          <button
            type="button"
            onClick={() => void loadActiveVehicles()}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Thử lại
          </button>
        </div>
      )}

      {calcSuccess && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{calcSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setCalcSuccess('')}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div>
            <label
              htmlFor="parking-billing-period-select"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Chọn kỳ thu áp dụng
            </label>
            <div className="relative">
              <Calendar className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="parking-billing-period-select"
                aria-label="Chọn kỳ thu áp dụng"
                value={selectedPeriodId}
                onChange={(e) => handlePeriodChange(e.target.value)}
                disabled={periodsLoading || billingPeriods.length === 0}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50"
              >
                {periodsLoading ? (
                  <option value="">Đang tải danh sách kỳ thu...</option>
                ) : billingPeriods.length === 0 ? (
                  <option value="">Chưa có kỳ thu nào</option>
                ) : (
                  billingPeriods.map((period) => (
                    <option key={period.id} value={period.id}>
                      {getPeriodLabel(period)}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {selectedPeriod && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm">
              <div className="space-y-0.5">
                <div className="font-medium text-slate-800">{getPeriodLabel(selectedPeriod)}</div>
                <div className="text-xs text-slate-500">
                  Hạn nộp: {formatDate(selectedPeriod.dueDate)}
                </div>
              </div>
              {periodStatusMeta && (
                <StatusBadge tone={periodStatusMeta.tone}>{periodStatusMeta.label}</StatusBadge>
              )}
            </div>
          )}
        </div>

        {isPeriodClosed && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 px-3.5 py-2.5 rounded-lg text-xs flex items-center gap-2">
            <Lock className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              Kỳ thu đã chốt sổ (CLOSED), không thể tính lại phí gửi xe cho kỳ này. Vui lòng chọn
              một kỳ thu đang mở (OPEN).
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryKpiCard
          title="Xe máy tính phí kỳ chọn"
          value={showVehicleMetrics && hasPeriodEstimate ? formatNumber(summary.motorbikeCount) : '—'}
          subtitle={
            showVehicleMetrics
              ? `Hiện đang gửi: ${formatNumber(currentActiveSummary.motorbikeCount)} • 70.000 đ/xe`
              : 'Đơn giá 70.000 đ/xe/tháng'
          }
          icon={Bike}
          tone="blue"
        />
        <SummaryKpiCard
          title="Ô tô tính phí kỳ chọn"
          value={showVehicleMetrics && hasPeriodEstimate ? formatNumber(summary.carCount) : '—'}
          subtitle={
            showVehicleMetrics
              ? `Hiện đang gửi: ${formatNumber(currentActiveSummary.carCount)} • 1.200.000 đ/xe`
              : 'Đơn giá 1.200.000 đ/xe/tháng'
          }
          icon={Car}
          tone="amber"
        />
        <SummaryKpiCard
          title="Tổng xe phát sinh phí kỳ chọn"
          value={showVehicleMetrics && hasPeriodEstimate ? formatNumber(summary.totalVehicles) : '—'}
          subtitle={
            showVehicleMetrics
              ? `Tổng xe đang gửi hiện tại: ${formatNumber(currentActiveSummary.totalVehicles)}`
              : 'Lọc theo ngày đăng ký / ngừng gửi'
          }
          icon={ParkingSquare}
          tone="slate"
        />
        <SummaryKpiCard
          title="Phí gửi xe dự kiến tháng"
          value={
            showVehicleMetrics && hasPeriodEstimate
              ? formatCurrency(summary.totalEstimatedFee)
              : '—'
          }
          subtitle={
            hasPeriodEstimate
              ? 'Tạm tính theo kỳ thu đang chọn'
              : 'Chưa xác định tháng/năm kỳ thu'
          }
          icon={Wallet}
          tone="emerald"
        />
      </div>

      {calcResult?.summary && (
        <div
          aria-label="Kết quả tính phí gửi xe"
          className="bg-white rounded-xl border border-emerald-200 shadow-xs p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Kết quả gộp phí gửi xe gần nhất
            </h2>
            <StatusBadge tone="success">Đã cập nhật vào kỳ thu</StatusBadge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm">
            <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
              <div className="text-xs text-slate-500">Hộ đã xử lý</div>
              <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                {formatNumber(calcResult.summary.processedHouseholds)}
              </div>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
              <div className="text-xs text-slate-500">Hóa đơn cập nhật</div>
              <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                {formatNumber(calcResult.summary.affectedInvoices)}
              </div>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
              <div className="text-xs text-slate-500">Tổng xe máy</div>
              <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                {formatNumber(calcResult.summary.totalMotorbikes)}
              </div>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
              <div className="text-xs text-slate-500">Tổng ô tô</div>
              <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                {formatNumber(calcResult.summary.totalCars)}
              </div>
            </div>
            <div className="bg-emerald-50 rounded-lg p-3 border border-emerald-200 col-span-2 sm:col-span-1">
              <div className="text-xs text-emerald-700">Tổng tiền phí gửi xe</div>
              <div className="font-bold text-emerald-800 mt-0.5 tabular-nums">
                {formatCurrency(calcResult.summary.totalParkingAmount)}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Bảng dự toán phí gửi xe theo loại phương tiện
          </h2>
          <Link to="/vehicles" className="text-xs font-medium text-blue-600 hover:underline">
            Quản lý danh sách xe →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Loại phương tiện</th>
                <th className="px-4 py-3 font-semibold text-right">Đơn giá tháng</th>
                <th className="px-4 py-3 font-semibold text-right">Số xe đang gửi</th>
                <th className="px-4 py-3 font-semibold text-right">Thành tiền dự kiến</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vehiclesLoading && !vehiclesLoaded ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                    Đang tải dữ liệu phương tiện...
                  </td>
                </tr>
              ) : vehiclesError ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                    Không thể tính dự toán do lỗi tải dữ liệu phương tiện.
                  </td>
                </tr>
              ) : !hasPeriodEstimate ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                    Chưa đủ thông tin tháng/năm của kỳ thu để tính dự toán.
                  </td>
                </tr>
              ) : (
                <>
                  <tr className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">Xe máy (MOTORBIKE)</td>
                    <td className="px-4 py-3 text-right text-slate-700 tabular-nums">
                      {formatCurrency(MOTORBIKE_RATE)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900 tabular-nums">
                      {formatNumber(summary.motorbikeCount)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(summary.motorbikeFee)}
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">Ô tô (CAR)</td>
                    <td className="px-4 py-3 text-right text-slate-700 tabular-nums">
                      {formatCurrency(CAR_RATE)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900 tabular-nums">
                      {formatNumber(summary.carCount)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(summary.carFee)}
                    </td>
                  </tr>
                  <tr className="bg-slate-50 font-semibold text-slate-900">
                    <td className="px-4 py-3">Tổng cộng</td>
                    <td className="px-4 py-3 text-right text-slate-500">—</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatNumber(summary.totalVehicles)}
                    </td>
                    <td className="px-4 py-3 text-right text-blue-700 tabular-nums">
                      {formatCurrency(summary.totalEstimatedFee)}
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Chi tiết xe đang gửi theo hộ khẩu
          </h2>
          {showVehicleMetrics && (
            <span className="text-xs text-slate-500">
              {formatNumber(summary.households.length)} hộ có phương tiện đang gửi
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Hộ khẩu / Căn hộ</th>
                <th className="px-4 py-3 font-semibold">Chủ hộ</th>
                <th className="px-4 py-3 font-semibold text-right">Xe máy</th>
                <th className="px-4 py-3 font-semibold text-right">Ô tô</th>
                <th className="px-4 py-3 font-semibold text-right">Phí dự kiến</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vehiclesLoading && !vehiclesLoaded ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Đang tải danh sách hộ gửi xe...
                  </td>
                </tr>
              ) : vehiclesError ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Không thể hiển thị chi tiết hộ gửi xe do lỗi kết nối.
                  </td>
                </tr>
              ) : !hasPeriodEstimate ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Chưa đủ thông tin tháng/năm của kỳ thu để lọc chi tiết hộ gửi xe.
                  </td>
                </tr>
              ) : summary.households.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-0">
                    <EmptyState
                      title="Chưa có phương tiện nào đang gửi"
                      description="Khi có hộ khẩu đăng ký xe đang hoạt động, bảng dự toán theo hộ sẽ hiển thị tại đây."
                    />
                  </td>
                </tr>
              ) : (
                summary.households.map((hh) => (
                  <tr key={hh.householdId || hh.householdCode} className="hover:bg-slate-50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      {hh.householdId ? (
                        <Link
                          to={`/households/${hh.householdId}`}
                          className="text-blue-600 font-medium hover:underline"
                        >
                          {hh.householdCode}
                          {hh.apartmentCode ? ` (${hh.apartmentCode})` : ''}
                        </Link>
                      ) : (
                        <span>
                          {hh.householdCode}
                          {hh.apartmentCode ? ` (${hh.apartmentCode})` : ''}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{hh.headName || '—'}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatNumber(hh.motorbikeCount)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatNumber(hh.carCount)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(hh.estimatedAmount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="parking-calc-dialog-title"
            className="bg-white rounded-xl border border-slate-200 shadow-lg max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="parking-calc-dialog-title"
                className="text-lg font-semibold text-slate-900"
              >
                Xác nhận tính phí gửi xe
              </h2>
              <button
                type="button"
                aria-label="Đóng hộp thoại xác nhận tính phí"
                onClick={closeConfirmDialog}
                disabled={calculating}
                className="text-slate-400 hover:text-slate-600 disabled:opacity-50 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {calcError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg"
              >
                {calcError}
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-sm space-y-1.5">
              <div>
                <span className="text-slate-500">Kỳ thu áp dụng: </span>
                <strong className="text-slate-900">{getPeriodLabel(selectedPeriod)}</strong>
              </div>
              {showVehicleMetrics && (
                <>
                  <div className="text-slate-700">
                    Số lượng đang gửi hiện tại:{' '}
                    <strong>{formatNumber(currentActiveSummary.motorbikeCount)}</strong> xe máy,{' '}
                    <strong>{formatNumber(currentActiveSummary.carCount)}</strong> ô tô
                  </div>
                  {hasPeriodEstimate ? (
                    <>
                      <div className="text-slate-700">
                        Xe phát sinh phí trong kỳ:{' '}
                        <strong>{formatNumber(summary.motorbikeCount)}</strong> xe máy,{' '}
                        <strong>{formatNumber(summary.carCount)}</strong> ô tô
                      </div>
                      <div className="text-slate-700">
                        Tổng phí dự kiến:{' '}
                        <strong className="text-blue-700">
                          {formatCurrency(summary.totalEstimatedFee)}
                        </strong>
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-500">
                      Chưa đủ thông tin tháng/năm của kỳ thu nên tạm ẩn tổng phí dự kiến.
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm px-3 py-3 rounded-lg flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <p>
                Hệ thống sẽ tính phí gửi xe theo đơn giá 70.000 đ/xe máy và 1.200.000 đ/ô tô cho
                các xe đang gửi và gộp vào hóa đơn của từng hộ trong kỳ thu đã chọn.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeConfirmDialog}
                disabled={calculating}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCalculate()}
                disabled={calculating}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {calculating ? 'Đang tính phí...' : 'Xác nhận tính phí'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
