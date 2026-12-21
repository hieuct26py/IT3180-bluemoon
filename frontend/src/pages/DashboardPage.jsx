import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Building2,
  Calendar,
  Car,
  CheckCircle2,
  HeartHandshake,
  Home,
  Receipt,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../config/navigation';
import { statsService } from '../services/statsService';

function toNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function formatNumber(value) {
  return toNumber(value).toLocaleString('vi-VN');
}

function formatCurrency(value) {
  return `${toNumber(value).toLocaleString('vi-VN')} đ`;
}

function formatPercent(value) {
  return `${toNumber(value).toLocaleString('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  })}%`;
}

function parseFiniteNumber(value) {
  if (value === undefined || value === null || value === '' || typeof value === 'boolean') {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizeDashboardStats(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};

  const occupiedApartments = toNumber(
    source.occupiedApartments ?? source.apartments?.occupied,
    0
  );
  const vacantApartments = toNumber(source.vacantApartments ?? source.apartments?.vacant, 0);
  const totalApartments = toNumber(
    source.totalApartments ?? source.apartments?.total,
    occupiedApartments + vacantApartments
  );

  const activeHouseholds = toNumber(
    source.activeHouseholds ?? source.totalActiveHouseholds ?? source.households?.active,
    0
  );
  const activeResidents = toNumber(
    source.activeResidents ?? source.totalActiveResidents ?? source.residents?.active,
    0
  );
  const activeVehicles = toNumber(
    source.activeVehicles ?? source.totalActiveVehicles ?? source.vehicles?.active,
    0
  );

  const totalDue = toNumber(
    source.totalDue ?? source.totalReceivable ?? source.totalBilled ?? source.financial?.totalDue,
    0
  );
  const totalCollected = toNumber(
    source.totalCollected ?? source.totalPaid ?? source.financial?.totalCollected,
    0
  );
  const totalOutstanding = toNumber(
    source.totalOutstanding ??
      source.totalDebt ??
      source.remainingDebt ??
      source.financial?.totalOutstanding,
    Math.max(0, totalDue - totalCollected)
  );

  const explicitCompletionRate = parseFiniteNumber(
    source.completionRate ??
      source.latestPeriodCompletionRate ??
      source.latestPeriod?.completionRate
  );
  const latestPeriodDue = parseFiniteNumber(source.latestPeriod?.totalDue);
  const latestPeriodCollected = parseFiniteNumber(source.latestPeriod?.totalCollected);

  let completionRate = null;
  if (explicitCompletionRate !== null) {
    completionRate = explicitCompletionRate;
  } else if (latestPeriodDue !== null && latestPeriodDue > 0 && latestPeriodCollected !== null) {
    completionRate = (latestPeriodCollected / latestPeriodDue) * 100;
  }

  const latestPeriodLabel =
    source.latestPeriod?.name ||
    source.latestPeriodName ||
    source.latestPeriod?.code ||
    source.latestPeriodCode ||
    '';

  const voluntaryTotal = toNumber(
    source.voluntaryTotal ??
      source.totalVoluntary ??
      source.totalVoluntaryFund ??
      source.financial?.voluntaryTotal,
    0
  );

  return {
    totalApartments,
    occupiedApartments,
    vacantApartments,
    activeHouseholds,
    activeResidents,
    activeVehicles,
    totalDue,
    totalCollected,
    totalOutstanding,
    completionRate,
    latestPeriodLabel,
    voluntaryTotal,
  };
}

function formatCompactCurrency(value) {
  const num = toNumber(value, 0);
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} tỷ`;
  }
  if (abs >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr`;
  }
  if (abs >= 1_000) {
    return `${Math.round(num / 1_000)}k`;
  }
  return String(num);
}

function extractList(raw, keys) {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return [];
  for (const key of keys) {
    if (Array.isArray(raw[key])) return raw[key];
  }
  return [];
}

function normalizePeriodStats(raw) {
  const list = extractList(raw, ['periods', 'items', 'rows', 'stats']);
  return list.map((item, index) => {
    const label =
      item?.periodName ||
      item?.name ||
      item?.code ||
      (item?.month && item?.year
        ? `T${item.month}/${item.year}`
        : item?.month
          ? `Tháng ${item.month}`
          : item?.label || `Kỳ ${index + 1}`);
    const totalDue = toNumber(
      item?.totalDue ?? item?.totalReceivable ?? item?.totalBilled ?? item?.due ?? item?.receivable,
      0
    );
    const totalCollected = toNumber(
      item?.totalCollected ?? item?.totalPaid ?? item?.collected ?? item?.paid,
      0
    );
    const totalOutstanding = toNumber(
      item?.totalOutstanding ??
        item?.totalDebt ??
        item?.remainingDebt ??
        item?.outstanding ??
        item?.debt,
      Math.max(0, totalDue - totalCollected)
    );
    const completionRate = toNumber(
      item?.completionRate ?? item?.rate,
      totalDue > 0 ? Math.round((totalCollected / totalDue) * 1000) / 10 : 0
    );

    return {
      id: item?.billingPeriodId || item?.id || `${label}-${index}`,
      label,
      totalDue,
      totalCollected,
      totalOutstanding,
      completionRate,
    };
  });
}

function normalizeVoluntaryStats(raw) {
  const list = extractList(raw, ['campaigns', 'funds', 'items', 'rows', 'breakdown']);
  return list.map((item, index) => {
    const name =
      item?.name ||
      item?.feeName ||
      item?.campaignName ||
      item?.title ||
      item?.code ||
      `Quỹ ${index + 1}`;
    const totalAmount = toNumber(
      item?.totalAmount ?? item?.totalCollected ?? item?.amount ?? item?.total,
      0
    );
    const householdCount = toNumber(
      item?.participatingHouseholds ??
        item?.householdCount ??
        item?.householdsCount ??
        item?.contributorCount ??
        item?.totalHouseholds,
      0
    );

    return {
      id: item?.feeTypeId || item?.id || `${name}-${index}`,
      name,
      totalAmount,
      householdCount,
    };
  });
}

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 5 }, (_, index) => CURRENT_YEAR - index);

function KpiCard({ title, value, subtitle, icon: Icon, tone = 'slate' }) {
  const toneClasses = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    indigo: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  return (
    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <p className="text-2xl font-bold text-slate-900 mt-1 break-words">{value}</p>
        {subtitle && <p className="text-xs text-slate-500 mt-1.5">{subtitle}</p>}
      </div>
      <div
        className={`h-10 w-10 rounded-lg border flex items-center justify-center shrink-0 ${
          toneClasses[tone] || toneClasses.slate
        }`}
      >
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const canViewCharts = user?.role === ROLES.ADMIN || user?.role === ROLES.ACCOUNTANT;

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedYear, setSelectedYear] = useState(CURRENT_YEAR);
  const [periodStats, setPeriodStats] = useState([]);
  const [periodLoading, setPeriodLoading] = useState(canViewCharts);
  const [periodError, setPeriodError] = useState('');
  const [voluntaryStats, setVoluntaryStats] = useState([]);
  const [voluntaryLoading, setVoluntaryLoading] = useState(canViewCharts);
  const [voluntaryError, setVoluntaryError] = useState('');
  const periodRequestIdRef = useRef(0);
  const voluntaryRequestIdRef = useRef(0);

  const chartsLoading = canViewCharts && (periodLoading || voluntaryLoading);

  const loadDashboardStats = useCallback(async (isCancelled) => {
    setLoading(true);
    setError('');
    try {
      const res = await statsService.getDashboardStats();
      if (isCancelled?.()) return;
      setStats(normalizeDashboardStats(res?.data));
    } catch (err) {
      if (isCancelled?.()) return;
      setError(
        err?.response?.data?.error?.message || 'Không thể tải dữ liệu thống kê tổng quan.'
      );
    } finally {
      if (!isCancelled?.()) {
        setLoading(false);
      }
    }
  }, []);

  const loadPeriodStats = useCallback(async (year, isCancelled) => {
    const requestId = ++periodRequestIdRef.current;
    setPeriodLoading(true);
    setPeriodError('');

    try {
      const res = await statsService.getStatsByPeriod({ year });
      if (isCancelled?.() || requestId !== periodRequestIdRef.current) return;
      setPeriodStats(normalizePeriodStats(res?.data));
    } catch (err) {
      if (isCancelled?.() || requestId !== periodRequestIdRef.current) return;
      setPeriodStats([]);
      setPeriodError(
        err?.response?.data?.error?.message || 'Không thể tải biểu đồ doanh thu theo kỳ thu.'
      );
    } finally {
      if (!isCancelled?.() && requestId === periodRequestIdRef.current) {
        setPeriodLoading(false);
      }
    }
  }, []);

  const loadVoluntaryStats = useCallback(async (year, isCancelled) => {
    const requestId = ++voluntaryRequestIdRef.current;
    setVoluntaryLoading(true);
    setVoluntaryError('');

    try {
      const res = await statsService.getVoluntaryStats({
        from: `${year}-01-01`,
        to: `${year}-12-31`,
      });
      if (isCancelled?.() || requestId !== voluntaryRequestIdRef.current) return;
      setVoluntaryStats(normalizeVoluntaryStats(res?.data));
    } catch (err) {
      if (isCancelled?.() || requestId !== voluntaryRequestIdRef.current) return;
      setVoluntaryStats([]);
      setVoluntaryError(
        err?.response?.data?.error?.message || 'Không thể tải biểu đồ quỹ tự nguyện.'
      );
    } finally {
      if (!isCancelled?.() && requestId === voluntaryRequestIdRef.current) {
        setVoluntaryLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadDashboardStats(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadDashboardStats]);

  useEffect(() => {
    if (!canViewCharts) return;
    let cancelled = false;
    void loadPeriodStats(selectedYear, () => cancelled);
    void loadVoluntaryStats(selectedYear, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [canViewCharts, loadPeriodStats, loadVoluntaryStats, selectedYear]);

  const handleRefreshAll = () => {
    void loadDashboardStats();
    if (!canViewCharts) return;
    void loadPeriodStats(selectedYear);
    void loadVoluntaryStats(selectedYear);
  };

  const residentCards = stats
    ? [
        {
          title: 'Căn hộ đang ở',
          value: `${formatNumber(stats.occupiedApartments)} / ${formatNumber(stats.totalApartments)}`,
          subtitle: `Còn trống: ${formatNumber(stats.vacantApartments)} căn hộ`,
          icon: Building2,
          tone: 'blue',
        },
        {
          title: 'Hộ khẩu đang cư trú',
          value: formatNumber(stats.activeHouseholds),
          subtitle: 'Hồ sơ hộ khẩu trạng thái ACTIVE',
          icon: Home,
          tone: 'emerald',
        },
        {
          title: 'Nhân khẩu hoạt động',
          value: formatNumber(stats.activeResidents),
          subtitle: 'Nhân khẩu đang cư trú tại chung cư',
          icon: Users,
          tone: 'indigo',
        },
        {
          title: 'Phương tiện gửi xe',
          value: formatNumber(stats.activeVehicles),
          subtitle: 'Xe máy & ô tô đang đăng ký gửi',
          icon: Car,
          tone: 'slate',
        },
      ]
    : [];

  const financialCards = stats
    ? [
        {
          title: 'Tổng phải thu',
          value: formatCurrency(stats.totalDue),
          subtitle: 'Tổng giá trị hóa đơn đã phát hành',
          icon: Receipt,
          tone: 'blue',
        },
        {
          title: 'Tổng đã thu',
          value: formatCurrency(stats.totalCollected),
          subtitle: 'Chỉ tính phiếu thu trạng thái COMPLETED',
          icon: CheckCircle2,
          tone: 'emerald',
        },
        {
          title: 'Tổng công nợ tồn',
          value: formatCurrency(stats.totalOutstanding),
          subtitle: 'Số tiền còn phải thu từ các hộ',
          icon: AlertCircle,
          tone: 'rose',
        },
        {
          title: 'Tỷ lệ hoàn thành kỳ gần nhất',
          value: stats.completionRate === null ? '—' : formatPercent(stats.completionRate),
          subtitle:
            stats.completionRate === null
              ? stats.latestPeriodLabel
                ? `Kỳ thu: ${stats.latestPeriodLabel} (chưa có số liệu)`
                : 'Chưa có số liệu tỷ lệ hoàn thành'
              : stats.latestPeriodLabel
                ? `Kỳ thu: ${stats.latestPeriodLabel}`
                : 'Theo kỳ thu phí gần nhất',
          icon: TrendingUp,
          tone: 'amber',
        },
        {
          title: 'Tổng quỹ tự nguyện',
          value: formatCurrency(stats.voluntaryTotal),
          subtitle: 'Tổng đóng góp các quỹ tự nguyện',
          icon: HeartHandshake,
          tone: 'indigo',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tổng quan hệ thống BlueMoon</h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi chỉ số cư dân, phương tiện, tình hình thu phí và quỹ tự nguyện.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={loading || chartsLoading}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading || chartsLoading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboardStats()}
            className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Đang tải dữ liệu tổng quan">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={`skeleton-top-${index}`}
                className="bg-white p-5 rounded-xl border border-slate-200 h-28 animate-pulse"
              >
                <div className="h-4 w-28 bg-slate-200 rounded" />
                <div className="h-7 w-24 bg-slate-200 rounded mt-3" />
                <div className="h-3 w-36 bg-slate-100 rounded mt-3" />
              </div>
            ))}
          </div>
          <p className="text-sm text-slate-500">Đang tải dữ liệu tổng quan...</p>
        </div>
      ) : stats ? (
        <div className="space-y-6">
          <section aria-label="Chỉ số cư dân và phương tiện" className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Quy mô căn hộ & cư dân
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {residentCards.map((card) => (
                <KpiCard key={card.title} {...card} />
              ))}
            </div>
          </section>

          <section aria-label="Chỉ số thu phí và quỹ tự nguyện" className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Tài chính & công nợ
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {financialCards.map((card) => (
                <KpiCard key={card.title} {...card} />
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {canViewCharts && (
        <section aria-label="Biểu đồ thống kê thu phí và quỹ tự nguyện" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Biểu đồ theo kỳ thu & quỹ tự nguyện
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Phân tích doanh thu theo kỳ thu trong năm và đóng góp các quỹ tự nguyện.
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <label
              htmlFor="dashboard-year-select"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600"
            >
              <Calendar className="h-4 w-4 text-slate-400" />
              <span>Năm</span>
            </label>
            <select
              id="dashboard-year-select"
              aria-label="Chọn năm thống kê"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              {YEAR_OPTIONS.map((yearOption) => (
                <option key={yearOption} value={yearOption}>
                  {yearOption}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Doanh thu & công nợ theo kỳ thu ({selectedYear})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  So sánh tổng phải thu, đã thu và công nợ tồn từng kỳ
                </p>
              </div>
              <BarChart3 className="h-5 w-5 text-blue-600 shrink-0" />
            </div>

            {periodLoading ? (
              <div className="h-72 flex items-center justify-center text-sm text-slate-500">
                Đang tải biểu đồ kỳ thu...
              </div>
            ) : periodError ? (
              <div
                role="alert"
                className="h-72 flex flex-col items-center justify-center gap-3 text-center px-4 bg-red-50/70 border border-red-200 rounded-lg"
              >
                <div className="flex items-center gap-2 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{periodError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadPeriodStats(selectedYear)}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
                >
                  Thử lại biểu đồ kỳ thu
                </button>
              </div>
            ) : periodStats.length === 0 ? (
              <div className="h-72 flex items-center justify-center text-sm text-slate-500 text-center px-4">
                Chưa có dữ liệu kỳ thu cho năm {selectedYear}.
              </div>
            ) : (
              <div className="w-full h-72" data-testid="period-revenue-chart">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  initialDimension={{ width: 520, height: 288 }}
                >
                  <BarChart data={periodStats} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis
                      tickFormatter={formatCompactCurrency}
                      tick={{ fontSize: 12, fill: '#475569' }}
                      width={56}
                    />
                    <Tooltip
                      formatter={(value, name) => [formatCurrency(value), name]}
                      contentStyle={{
                        borderRadius: '0.5rem',
                        borderColor: '#e2e8f0',
                        fontSize: '0.875rem',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '0.75rem' }} />
                    <Bar dataKey="totalDue" name="Phải thu" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar
                      dataKey="totalCollected"
                      name="Đã thu"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="totalOutstanding"
                      name="Còn nợ"
                      fill="#f43f5e"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Tổng hợp Quỹ tự nguyện ({selectedYear})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tổng số tiền đóng góp và số hộ tham gia theo từng quỹ
                </p>
              </div>
              <HeartHandshake className="h-5 w-5 text-indigo-600 shrink-0" />
            </div>

            {voluntaryLoading ? (
              <div className="h-72 flex items-center justify-center text-sm text-slate-500">
                Đang tải biểu đồ quỹ tự nguyện...
              </div>
            ) : voluntaryError ? (
              <div
                role="alert"
                className="h-72 flex flex-col items-center justify-center gap-3 text-center px-4 bg-red-50/70 border border-red-200 rounded-lg"
              >
                <div className="flex items-center gap-2 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{voluntaryError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadVoluntaryStats(selectedYear)}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
                >
                  Thử lại biểu đồ quỹ
                </button>
              </div>
            ) : voluntaryStats.length === 0 ? (
              <div className="h-72 flex items-center justify-center text-sm text-slate-500 text-center px-4">
                Chưa có dữ liệu đóng góp quỹ tự nguyện cho năm {selectedYear}.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="w-full h-64" data-testid="voluntary-fund-chart">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    initialDimension={{ width: 520, height: 256 }}
                  >
                    <BarChart
                      data={voluntaryStats}
                      margin={{ top: 8, right: 12, left: 4, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                      <YAxis
                        tickFormatter={formatCompactCurrency}
                        tick={{ fontSize: 12, fill: '#475569' }}
                        width={56}
                      />
                      <Tooltip
                        formatter={(value, name) =>
                          name === 'Số hộ tham gia'
                            ? [formatNumber(value), name]
                            : [formatCurrency(value), name]
                        }
                        contentStyle={{
                          borderRadius: '0.5rem',
                          borderColor: '#e2e8f0',
                          fontSize: '0.875rem',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '0.75rem' }} />
                      <Bar
                        dataKey="totalAmount"
                        name="Tổng đóng góp"
                        fill="#6366f1"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="border-t border-slate-100 pt-3 space-y-2">
                  {voluntaryStats.map((fund) => (
                    <div
                      key={fund.id}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 truncate">{fund.name}</p>
                        <p className="text-xs text-slate-500">
                          {formatNumber(fund.householdCount)} hộ tham gia
                        </p>
                      </div>
                      <span className="font-semibold text-indigo-700 shrink-0">
                        {formatCurrency(fund.totalAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        </section>
      )}
    </div>
  );
}
