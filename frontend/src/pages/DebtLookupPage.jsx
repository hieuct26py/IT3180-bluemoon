import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  RefreshCw,
  RotateCcw,
  Search,
  SearchCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { statsService } from '../services/statsService';
import { v2Service } from '../services/v2Service';
import { getTodayInVietnam } from '../utils/date';

const DEBT_STATUS_META = {
  UNPAID: {
    label: 'Chưa thu',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
  PARTIAL: {
    label: 'Thu một phần',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
};

const INITIAL_FILTERS = {
  billingPeriodId: '',
  floor: '',
  status: '',
  search: '',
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

function getRemainingAmount(debtor) {
  if (debtor?.remainingAmount !== undefined && debtor?.remainingAmount !== null) {
    return Math.max(0, toNumber(debtor.remainingAmount, 0));
  }
  return Math.max(0, toNumber(debtor?.totalAmount, 0) - toNumber(debtor?.paidAmount, 0));
}

function SummaryKpiCard({ title, value, subtitle, icon: Icon, tone = 'slate' }) {
  const toneClasses = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    red: 'bg-red-50 text-red-600 border-red-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  return (
    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{title}</p>
        <p className="text-xl font-bold text-slate-900 mt-1 break-words">{value}</p>
        {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
      </div>
      <div
        className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 ${
          toneClasses[tone] || toneClasses.slate
        }`}
      >
        <Icon className="h-4 w-4" />
      </div>
    </div>
  );
}

export function DebtLookupPage() {
  const [debtors, setDebtors] = useState([]);
  const [summaryMeta, setSummaryMeta] = useState(null);
  const [billingPeriods, setBillingPeriods] = useState([]);
  const [periodsLoading, setPeriodsLoading] = useState(true);
  const [periodsError, setPeriodsError] = useState('');
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');
  const requestIdRef = useRef(0);
  const periodsRequestIdRef = useRef(0);

  // Recompute Vietnam date on each render so refreshes after midnight show overdue badges
  const todayInVietnam = getTodayInVietnam();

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
      setFilters((prev) => {
        if (prev.billingPeriodId && !collected.some((period) => period.id === prev.billingPeriodId)) {
          return { ...prev, billingPeriodId: '' };
        }
        return prev;
      });
    } catch (err) {
      if (requestId !== periodsRequestIdRef.current) return;
      setPeriodsError(
        err?.response?.data?.error?.message || 'Không thể tải danh sách kỳ thu cho bộ lọc.'
      );
    } finally {
      if (requestId === periodsRequestIdRef.current) {
        setPeriodsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadBillingPeriods();
    return () => {
      periodsRequestIdRef.current += 1;
    };
  }, [loadBillingPeriods]);

  const loadDebtors = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await statsService.getDebtors({
        ...filters,
        page,
        limit: 20,
      });
      if (requestId !== requestIdRef.current) return;

      const list = Array.isArray(res?.data) ? res.data : [];
      setDebtors(list);
      setSummaryMeta(res?.summary || res?.meta?.summary || null);
      setMeta(res?.meta || { total: list.length, page, limit: 20, totalPages: 1 });
      setHasLoaded(true);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách công nợ.');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [filters, page]);

  useEffect(() => {
    void loadDebtors();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadDebtors]);

  const handleFilterChange = (field, value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setPage(1);
    setFilters(INITIAL_FILTERS);
  };

  const summaryStats = useMemo(() => {
    if (!hasLoaded || loading || error) {
      return null;
    }

    const totalDebtors =
      summaryMeta?.totalDebtors !== undefined
        ? toNumber(summaryMeta.totalDebtors, 0)
        : toNumber(meta?.total, debtors.length);

    const pageRemainingDebt = debtors.reduce((sum, item) => sum + getRemainingAmount(item), 0);
    const totalRemainingDebt =
      summaryMeta?.totalRemainingAmount !== undefined
        ? toNumber(summaryMeta.totalRemainingAmount, pageRemainingDebt)
        : pageRemainingDebt;

    const pageUnpaidCount = debtors.filter((item) => item?.status === 'UNPAID').length;
    const unpaidCount =
      summaryMeta?.unpaidCount !== undefined
        ? toNumber(summaryMeta.unpaidCount, pageUnpaidCount)
        : pageUnpaidCount;

    const pagePartialCount = debtors.filter((item) => item?.status === 'PARTIAL').length;
    const partialCount =
      summaryMeta?.partialCount !== undefined
        ? toNumber(summaryMeta.partialCount, pagePartialCount)
        : pagePartialCount;

    const isPaginatedSlice =
      summaryMeta?.totalRemainingAmount === undefined && toNumber(meta?.total, 0) > debtors.length;

    return {
      totalDebtors,
      totalRemainingDebt,
      unpaidCount,
      partialCount,
      isPaginatedSlice,
    };
  }, [debtors, error, hasLoaded, loading, meta?.total, summaryMeta]);

  const handleRefresh = () => {
    void loadDebtors();
    void loadBillingPeriods();
  };

  const totalPages = Math.max(1, Number(meta?.totalPages) || 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <SearchCheck className="h-6 w-6 text-blue-600" />
            <span>Tra cứu Công nợ</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi các hóa đơn chưa thanh toán hoặc mới thu một phần theo kỳ thu, tầng và hộ khẩu.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading || periodsLoading}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading || periodsLoading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      <div
        aria-label="Tóm tắt công nợ"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <SummaryKpiCard
          title="Tổng hóa đơn công nợ"
          value={summaryStats ? formatNumber(summaryStats.totalDebtors) : '—'}
          subtitle="Tổng số hóa đơn đang còn dư nợ"
          icon={Users}
          tone="blue"
        />
        <SummaryKpiCard
          title="Tổng tiền còn nợ"
          value={summaryStats ? formatCurrency(summaryStats.totalRemainingDebt) : '—'}
          subtitle={
            summaryStats?.isPaginatedSlice
              ? `Tổng trên trang hiện tại (${debtors.length}/${summaryStats.totalDebtors})`
              : 'Tổng số tiền còn phải thu'
          }
          icon={Wallet}
          tone="rose"
        />
        <SummaryKpiCard
          title="Hóa đơn Chưa thu (UNPAID)"
          value={summaryStats ? formatNumber(summaryStats.unpaidCount) : '—'}
          subtitle={
            summaryStats?.isPaginatedSlice ? 'Trên trang hiện tại' : 'Chưa ghi nhận thanh toán'
          }
          icon={AlertTriangle}
          tone="red"
        />
        <SummaryKpiCard
          title="Thu một phần (PARTIAL)"
          value={summaryStats ? formatNumber(summaryStats.partialCount) : '—'}
          subtitle={
            summaryStats?.isPaginatedSlice ? 'Trên trang hiện tại' : 'Đã thanh toán một phần'
          }
          icon={Clock}
          tone="amber"
        />
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Tìm công nợ"
            placeholder="Tìm mã HĐ, mã hộ, căn hộ, chủ hộ..."
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <select
          aria-label="Lọc theo kỳ thu"
          value={filters.billingPeriodId}
          onChange={(e) => handleFilterChange('billingPeriodId', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả kỳ thu</option>
          {billingPeriods.map((period) => (
            <option key={period.id} value={period.id}>
              {period.name || period.code}
              {period.code && period.name && !period.name.includes(period.code)
                ? ` (${period.code})`
                : ''}
            </option>
          ))}
        </select>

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
          aria-label="Lọc trạng thái công nợ"
          value={filters.status}
          onChange={(e) => handleFilterChange('status', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả trạng thái nợ</option>
          <option value="UNPAID">Chưa thu (UNPAID)</option>
          <option value="PARTIAL">Thu một phần (PARTIAL)</option>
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

      {periodsError && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{periodsError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadBillingPeriods()}
            disabled={periodsLoading}
            className="text-xs font-semibold underline cursor-pointer shrink-0 disabled:opacity-60"
          >
            Thử lại kỳ thu
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadDebtors()}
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
                <th className="px-4 py-3 font-semibold">Mã hóa đơn</th>
                <th className="px-4 py-3 font-semibold">Kỳ thu</th>
                <th className="px-4 py-3 font-semibold">Hộ khẩu / Căn hộ</th>
                <th className="px-4 py-3 font-semibold">Chủ hộ</th>
                <th className="px-4 py-3 font-semibold text-right">Phải thu</th>
                <th className="px-4 py-3 font-semibold text-right">Đã thu</th>
                <th className="px-4 py-3 font-semibold text-right">Còn nợ</th>
                <th className="px-4 py-3 font-semibold">Hạn nộp</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    Đang tải danh sách công nợ...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    Không thể hiển thị dữ liệu công nợ do lỗi kết nối. Vui lòng thử lại.
                  </td>
                </tr>
              ) : debtors.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    Không có hóa đơn công nợ nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                debtors.map((debtor) => {
                  const household = debtor.household || {};
                  const householdId = household.id || debtor.householdId;
                  const apartment = household.apartment || {};
                  const headResident = household.headResident || null;
                  const remaining = getRemainingAmount(debtor);
                  const statusMeta = DEBT_STATUS_META[debtor.status] || {
                    label: debtor.status || '—',
                    className: 'bg-slate-100 text-slate-600 border-slate-200',
                  };
                  const dueDateStr = debtor.dueDate ? String(debtor.dueDate).slice(0, 10) : '';
                  const isOverdue = Boolean(dueDateStr && dueDateStr < todayInVietnam);

                  return (
                    <tr key={debtor.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {debtor.invoiceCode || '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {debtor.billingPeriod?.name || debtor.billingPeriod?.code || '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {householdId ? (
                          <Link
                            to={`/households/${householdId}`}
                            className="text-blue-600 font-medium hover:underline"
                          >
                            {household.householdCode || householdId}
                            {apartment.code ? ` (P.${apartment.code})` : ''}
                          </Link>
                        ) : (
                          <span className="text-slate-600">
                            {household.householdCode || '—'}
                            {apartment.code ? ` (P.${apartment.code})` : ''}
                          </span>
                        )}
                        {apartment.floor !== undefined && apartment.floor !== null && (
                          <div className="text-xs text-slate-500">Tầng {apartment.floor}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div>{headResident?.fullName || '—'}</div>
                        {headResident?.phone && (
                          <div className="text-xs text-slate-500">{headResident.phone}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                        {formatCurrency(debtor.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-700 whitespace-nowrap">
                        {formatCurrency(debtor.paidAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-rose-700 whitespace-nowrap">
                        {formatCurrency(remaining)}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        <div>{formatDate(debtor.dueDate)}</div>
                        {isOverdue && (
                          <span className="inline-block text-[11px] font-medium text-red-600">
                            Quá hạn
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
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
    </div>
  );
}
