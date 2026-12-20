import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Car,
  CheckCircle2,
  HeartHandshake,
  Home,
  Receipt,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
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

  const fallbackRate = totalDue > 0 ? (totalCollected / totalDue) * 100 : 0;
  const completionRate = toNumber(
    source.completionRate ??
      source.latestPeriodCompletionRate ??
      source.latestPeriod?.completionRate,
    fallbackRate
  );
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
  const [stats, setStats] = useState(() => normalizeDashboardStats(null));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  useEffect(() => {
    let cancelled = false;
    void loadDashboardStats(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadDashboardStats]);

  const residentCards = [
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
  ];

  const financialCards = [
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
      value: formatPercent(stats.completionRate),
      subtitle: stats.latestPeriodLabel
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
  ];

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
          onClick={() => void loadDashboardStats()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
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
      ) : (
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
      )}
    </div>
  );
}
