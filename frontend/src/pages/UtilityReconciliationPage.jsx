import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Car,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  Info,
  RefreshCw,
  Scale,
  Wallet,
  X,
} from 'lucide-react';
import { v2Service } from '../services/v2Service';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton';
import { StatusBadge } from '../components/ui/StatusBadge';

const EXPORT_FORMAT_OPTIONS = [
  { value: 'xlsx', label: 'Excel (.xlsx)' },
  { value: 'csv', label: 'CSV (.csv)' },
];

const UTILITY_TYPE_DEFINITIONS = [
  { key: 'ELECTRICITY', label: 'Tiền điện', tone: 'warning', flatKey: 'electricityAmount' },
  { key: 'WATER', label: 'Tiền nước', tone: 'info', flatKey: 'waterAmount' },
  { key: 'INTERNET', label: 'Internet', tone: 'neutral', flatKey: 'internetAmount' },
];

const UTILITY_STATUS_DEFINITIONS = [
  { key: 'IMPORTED', label: 'Đã import (chờ lên hóa đơn)', tone: 'neutral' },
  { key: 'BILLED', label: 'Đã gộp hóa đơn (chờ thu)', tone: 'info' },
  { key: 'PAID', label: 'Đã thu hộ xong', tone: 'success' },
];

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

function getPeriodLabel(period) {
  if (!period) return '';
  if (period.name && period.code && !period.name.includes(period.code)) {
    return `${period.name} (${period.code})`;
  }
  return period.name || period.code || period.id;
}

function findBreakdownEntry(source, key, keyFields) {
  if (!source) return null;
  if (Array.isArray(source)) {
    return source.find((item) => keyFields.some((field) => item?.[field] === key)) || null;
  }
  if (typeof source === 'object') {
    return source[key] || source[key.toLowerCase()] || null;
  }
  return null;
}

function normalizeStatusBreakdown(entry) {
  if (!entry || typeof entry !== 'object') {
    return {
      IMPORTED: { count: 0, amount: 0 },
      BILLED: { count: 0, amount: 0 },
      PAID: { count: 0, amount: 0 },
    };
  }

  const nested = entry.byStatus && typeof entry.byStatus === 'object' ? entry.byStatus : {};
  return {
    IMPORTED: {
      count: toNumber(entry.importedCount ?? nested.IMPORTED?.count, 0),
      amount: toNumber(
        entry.importedAmount ?? nested.IMPORTED?.totalAmount ?? nested.IMPORTED?.amount,
        0
      ),
    },
    BILLED: {
      count: toNumber(entry.billedCount ?? nested.BILLED?.count, 0),
      amount: toNumber(
        entry.billedAmount ?? nested.BILLED?.totalAmount ?? nested.BILLED?.amount,
        0
      ),
    },
    PAID: {
      count: toNumber(entry.paidCount ?? nested.PAID?.count, 0),
      amount: toNumber(entry.paidAmount ?? nested.PAID?.totalAmount ?? nested.PAID?.amount, 0),
    },
  };
}

function normalizeV2Summary(raw) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const parkingRaw =
    raw.parking && typeof raw.parking === 'object'
      ? raw.parking
      : raw.parkingRevenue && typeof raw.parkingRevenue === 'object'
        ? raw.parkingRevenue
        : {};
  const vehiclesRaw = raw.vehicles && typeof raw.vehicles === 'object' ? raw.vehicles : {};
  const utilitiesRaw =
    raw.utilities && typeof raw.utilities === 'object'
      ? raw.utilities
      : raw.utilityBills && typeof raw.utilityBills === 'object'
        ? raw.utilityBills
        : {};

  const motorbikeCount = toNumber(
    parkingRaw.motorbikeCount ??
      parkingRaw.motorbikes ??
      vehiclesRaw.motorbike ??
      vehiclesRaw.motorbikes ??
      raw.motorbikeCount,
    0
  );
  const carCount = toNumber(
    parkingRaw.carCount ?? parkingRaw.cars ?? vehiclesRaw.car ?? vehiclesRaw.cars ?? raw.carCount,
    0
  );
  const activeVehicles = toNumber(
    parkingRaw.activeVehicles ??
      parkingRaw.vehicleCount ??
      vehiclesRaw.active ??
      vehiclesRaw.total ??
      raw.activeVehicles,
    motorbikeCount + carCount
  );

  const parkingTotalDue = toNumber(
    parkingRaw.totalDue ??
      parkingRaw.totalBilled ??
      parkingRaw.billedAmount ??
      parkingRaw.expectedRevenue ??
      parkingRaw.revenue ??
      parkingRaw.totalAmount ??
      raw.parkingTotalDue ??
      raw.parkingRevenue,
    0
  );
  const parkingTotalCollected = toNumber(
    parkingRaw.totalCollected ??
      parkingRaw.paidAmount ??
      parkingRaw.collectedAmount ??
      parkingRaw.collected ??
      raw.parkingTotalCollected,
    0
  );
  const parkingTotalOutstanding = toNumber(
    parkingRaw.totalOutstanding ??
      parkingRaw.remainingAmount ??
      parkingRaw.outstandingAmount ??
      raw.parkingTotalOutstanding,
    Math.max(0, parkingTotalDue - parkingTotalCollected)
  );

  const byTypeSource = utilitiesRaw.byType ?? utilitiesRaw.breakdownByType ?? raw.utilityByType;
  const byStatusSource =
    utilitiesRaw.byStatus ?? utilitiesRaw.breakdownByStatus ?? raw.utilityByStatus;

  const byType = UTILITY_TYPE_DEFINITIONS.map((def) => {
    const entry = findBreakdownEntry(byTypeSource, def.key, ['utilityType', 'type', 'code']) || {};
    const statuses = normalizeStatusBreakdown(entry);
    const statusAmountSum =
      statuses.IMPORTED.amount + statuses.BILLED.amount + statuses.PAID.amount;
    const statusCountSum = statuses.IMPORTED.count + statuses.BILLED.count + statuses.PAID.count;

    const totalAmount = toNumber(
      entry.totalAmount ?? entry.amount ?? utilitiesRaw[def.flatKey] ?? raw[def.flatKey],
      statusAmountSum
    );
    const count = toNumber(entry.count ?? entry.billCount ?? entry.totalCount, statusCountSum);

    return {
      key: def.key,
      label: def.label,
      tone: def.tone,
      count,
      totalAmount,
      importedAmount: statuses.IMPORTED.amount,
      billedAmount: statuses.BILLED.amount,
      paidAmount: statuses.PAID.amount,
    };
  });

  const byStatus = UTILITY_STATUS_DEFINITIONS.map((def) => {
    const entry = findBreakdownEntry(byStatusSource, def.key, ['status', 'code']) || {};
    const fallbackAmount = byType.reduce((sum, item) => {
      if (def.key === 'IMPORTED') return sum + item.importedAmount;
      if (def.key === 'BILLED') return sum + item.billedAmount;
      return sum + item.paidAmount;
    }, 0);
    const count = toNumber(entry.count ?? entry.billCount ?? entry.totalCount, 0);
    const totalAmount = toNumber(entry.totalAmount ?? entry.amount, fallbackAmount);
    return {
      key: def.key,
      label: def.label,
      tone: def.tone,
      count,
      totalAmount,
    };
  });

  const typeAmountSum = byType.reduce((sum, item) => sum + item.totalAmount, 0);
  const typeCountSum = byType.reduce((sum, item) => sum + item.count, 0);
  const statusCountSum = byStatus.reduce((sum, item) => sum + item.count, 0);
  const statusAmountSum = byStatus.reduce((sum, item) => sum + item.totalAmount, 0);

  const totalUtilityAmount = toNumber(
    utilitiesRaw.totalAmount ??
      utilitiesRaw.amount ??
      raw.utilityTotalAmount ??
      raw.totalUtilityAmount,
    typeAmountSum || statusAmountSum
  );
  const totalUtilityCount = toNumber(
    utilitiesRaw.totalCount ??
      utilitiesRaw.count ??
      utilitiesRaw.billCount ??
      raw.utilityTotalCount,
    typeCountSum || statusCountSum
  );

  const rawRows = Array.isArray(raw.items)
    ? raw.items
    : Array.isArray(raw.rows)
      ? raw.rows
      : Array.isArray(raw.apartments)
        ? raw.apartments
        : [];

  return {
    parking: {
      activeVehicles,
      motorbikeCount,
      carCount,
      totalDue: parkingTotalDue,
      totalCollected: parkingTotalCollected,
      totalOutstanding: parkingTotalOutstanding,
    },
    utilities: {
      totalAmount: totalUtilityAmount,
      totalCount: totalUtilityCount,
      byType,
      byStatus,
      rows: rawRows,
    },
  };
}

async function extractDownloadErrorMessage(err, fallback) {
  const data = err?.response?.data;
  if (data && typeof Blob !== 'undefined' && data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.error?.message) return parsed.error.message;
    } catch {
      return fallback;
    }
  }
  return data?.error?.message || fallback;
}

export function UtilityReconciliationPage() {
  const [billingPeriods, setBillingPeriods] = useState([]);
  const [periodsLoading, setPeriodsLoading] = useState(true);
  const [periodsError, setPeriodsError] = useState('');
  const [selectedPeriodId, setSelectedPeriodId] = useState('');

  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  const [exportFormat, setExportFormat] = useState('xlsx');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [exportNotice, setExportNotice] = useState('');

  const periodsRequestIdRef = useRef(0);
  const summaryRequestIdRef = useRef(0);
  const exportingRef = useRef(false);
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
        if (prev && !collected.some((item) => item.id === prev)) {
          return '';
        }
        return prev;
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

  const loadV2Summary = useCallback(async (periodId) => {
    const requestId = ++summaryRequestIdRef.current;
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const res = await v2Service.getV2SummaryStats(
        periodId ? { billingPeriodId: periodId } : {}
      );
      if (requestId !== summaryRequestIdRef.current) return;
      setSummary(normalizeV2Summary(res?.data));
    } catch (err) {
      if (requestId !== summaryRequestIdRef.current) return;
      setSummary(null);
      setSummaryError(
        err?.response?.data?.error?.message ||
          'Không thể tải dữ liệu thống kê & đối soát thu hộ v2.0.'
      );
    } finally {
      if (requestId === summaryRequestIdRef.current) {
        setSummaryLoading(false);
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
    void loadV2Summary(selectedPeriodId);
    return () => {
      summaryRequestIdRef.current += 1;
    };
  }, [loadV2Summary, selectedPeriodId]);

  const selectedPeriod = useMemo(
    () => billingPeriods.find((period) => period.id === selectedPeriodId) || null,
    [billingPeriods, selectedPeriodId]
  );

  const hasAnyData = useMemo(() => {
    if (!summary) return false;
    const { parking, utilities } = summary;
    return (
      parking.activeVehicles > 0 ||
      parking.totalDue > 0 ||
      parking.totalCollected > 0 ||
      parking.totalOutstanding > 0 ||
      utilities.totalAmount > 0 ||
      utilities.totalCount > 0 ||
      utilities.rows.length > 0
    );
  }, [summary]);

  const handlePeriodChange = (value) => {
    setSelectedPeriodId(value);
    setExportError('');
    setExportNotice('');
  };

  const handleFormatChange = (value) => {
    setExportFormat(value);
    setExportError('');
    setExportNotice('');
  };

  const handleExport = async (event) => {
    event.preventDefault();
    if (exportingRef.current || exporting) return;

    exportingRef.current = true;
    setExporting(true);
    setExportError('');
    setExportNotice('');

    try {
      await v2Service.exportUtilitiesReport({
        ...(selectedPeriodId ? { billingPeriodId: selectedPeriodId } : {}),
        format: exportFormat,
      });
      if (!isMountedRef.current) return;
      const scopeLabel = selectedPeriod ? `kỳ ${getPeriodLabel(selectedPeriod)} ` : '';
      const extLabel = exportFormat === 'csv' ? 'CSV (.csv)' : 'Excel (.xlsx)';
      setExportNotice(
        `Đã tải xuống bảng đối soát thu hộ ${scopeLabel}định dạng ${extLabel} thành công.`
      );
    } catch (err) {
      if (!isMountedRef.current) return;
      const message = await extractDownloadErrorMessage(
        err,
        'Không thể xuất bảng đối soát thu hộ. Vui lòng thử lại.'
      );
      if (!isMountedRef.current) return;
      setExportError(message);
    } finally {
      exportingRef.current = false;
      if (isMountedRef.current) {
        setExporting(false);
      }
    }
  };

  const typeTotals = useMemo(() => {
    const byType = summary?.utilities?.byType || [];
    return byType.reduce(
      (acc, row) => ({
        count: acc.count + row.count,
        importedAmount: acc.importedAmount + row.importedAmount,
        billedAmount: acc.billedAmount + row.billedAmount,
        paidAmount: acc.paidAmount + row.paidAmount,
        totalAmount: acc.totalAmount + row.totalAmount,
      }),
      { count: 0, importedAmount: 0, billedAmount: 0, paidAmount: 0, totalAmount: 0 }
    );
  }, [summary]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Scale className="h-6 w-6 text-blue-600" aria-hidden="true" />
            <span>Đối soát Thu hộ &amp; Doanh thu BQT (v2.0)</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Thống kê tách bạch doanh thu gửi xe của Ban Quản trị và khoản thu hộ Điện – Nước –
            Internet cho nhà cung cấp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link
            to="/utilities/import"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileUp className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <span>Import bảng kê</span>
          </Link>
          <button
            type="button"
            onClick={() => void loadV2Summary(selectedPeriodId)}
            disabled={summaryLoading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${summaryLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Làm mới số liệu</span>
          </button>
        </div>
      </div>

      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-sm text-blue-900"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
        <p>
          <strong>Nguyên tắc hạch toán tách bạch:</strong> Tiền phí gửi xe thuộc{' '}
          <strong>Doanh thu BQT</strong>. Các khoản Điện – Nước – Internet là{' '}
          <strong>Tiền thu hộ nhà cung cấp</strong>, được đối soát riêng biệt và không cộng vào
          doanh thu Ban Quản trị.
        </p>
      </div>

      <section
        aria-label="Bộ lọc và xuất bảng đối soát thu hộ"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <form onSubmit={handleExport} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 items-end">
            <div>
              <label
                htmlFor="reconciliation-billing-period"
                className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700"
              >
                <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>Kỳ thu tháng</span>
              </label>
              <select
                id="reconciliation-billing-period"
                aria-label="Chọn kỳ thu đối soát"
                value={selectedPeriodId}
                disabled={periodsLoading}
                onChange={(e) => handlePeriodChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
              >
                <option value="">
                  {periodsLoading ? 'Đang tải kỳ thu...' : 'Tất cả kỳ thu'}
                </option>
                {billingPeriods.map((period) => (
                  <option key={period.id} value={period.id}>
                    {getPeriodLabel(period)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="reconciliation-export-format"
                className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700"
              >
                <FileSpreadsheet className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>Định dạng xuất đối soát</span>
              </label>
              <select
                id="reconciliation-export-format"
                aria-label="Chọn định dạng bảng đối soát"
                value={exportFormat}
                onChange={(e) => handleFormatChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                {EXPORT_FORMAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <button
                type="submit"
                disabled={exporting || summaryLoading}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>
                  {exporting ? 'Đang xuất bảng đối soát...' : 'Xuất bảng đối soát'}
                </span>
              </button>
            </div>
          </div>
        </form>

        {periodsError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{periodsError}</span>
            </span>
            <button
              type="button"
              onClick={() => void loadBillingPeriods()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tải lại kỳ thu</span>
            </button>
          </div>
        )}

        {exportNotice && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{exportNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setExportNotice('')}
              aria-label="Đóng thông báo xuất đối soát"
              className="rounded p-1 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {exportError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{exportError}</span>
            </span>
            <button
              type="button"
              onClick={() => setExportError('')}
              aria-label="Đóng thông báo lỗi xuất đối soát"
              className="rounded p-1 hover:bg-red-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {summaryLoading ? (
        <div
          aria-busy="true"
          aria-label="Đang tải dữ liệu đối soát v2"
          className="rounded-xl border border-slate-200 bg-white shadow-xs"
        >
          <LoadingSkeleton rows={5} label="Đang tải số liệu đối soát thu hộ v2..." />
        </div>
      ) : summaryError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{summaryError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadV2Summary(selectedPeriodId)}
            className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700 sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : !summary || !hasAnyData ? (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <EmptyState
            title="Chưa có dữ liệu đối soát v2.0"
            description={
              selectedPeriod
                ? `Kỳ ${getPeriodLabel(selectedPeriod)} chưa phát sinh dữ liệu phí gửi xe hoặc bảng kê thu hộ Điện – Nước – Internet.`
                : 'Hệ thống chưa ghi nhận dữ liệu gửi xe hoặc bảng kê thu hộ Điện – Nước – Internet.'
            }
            action={
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                {selectedPeriodId && (
                  <button
                    type="button"
                    onClick={() => handlePeriodChange('')}
                    className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Xem tất cả kỳ thu
                  </button>
                )}
                <Link
                  to="/utilities/import"
                  className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Import bảng kê thu hộ
                </Link>
              </div>
            }
          />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section
              aria-labelledby="bqt-parking-revenue-heading"
              className="rounded-xl border border-emerald-200 bg-white shadow-xs overflow-hidden"
            >
              <div className="border-b border-emerald-100 bg-emerald-50/70 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Car className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                    <h2
                      id="bqt-parking-revenue-heading"
                      className="text-base font-semibold text-emerald-950"
                    >
                      Doanh thu BQT — Phí gửi xe
                    </h2>
                  </div>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    Nguồn thu nội bộ của Ban Quản trị từ phương tiện cư dân
                  </p>
                </div>
                <StatusBadge tone="success">Doanh thu BQT</StatusBadge>
              </div>

              <div className="p-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-medium text-slate-500">Phương tiện đang gửi</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                    {formatNumber(summary.parking.activeVehicles)} xe
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Xe máy: {formatNumber(summary.parking.motorbikeCount)} • Ô tô:{' '}
                    {formatNumber(summary.parking.carCount)}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-medium text-slate-500">Phải thu gửi xe</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                    {formatCurrency(summary.parking.totalDue)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">Tổng cước gửi xe đã phát hành</p>
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
                  <p className="text-xs font-medium text-emerald-800">Đã thu gửi xe</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
                    {formatCurrency(summary.parking.totalCollected)}
                  </p>
                  <p className="mt-1 text-xs text-emerald-700">Thuộc doanh thu thực thu BQT</p>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4">
                  <p className="text-xs font-medium text-amber-800">Còn nợ gửi xe</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
                    {formatCurrency(summary.parking.totalOutstanding)}
                  </p>
                  <p className="mt-1 text-xs text-amber-800">Số dư cần tiếp tục thu</p>
                </div>
              </div>
            </section>

            <section
              aria-labelledby="passthrough-utility-heading"
              className="rounded-xl border border-indigo-200 bg-white shadow-xs overflow-hidden"
            >
              <div className="border-b border-indigo-100 bg-indigo-50/70 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Wallet className="h-5 w-5 text-indigo-700" aria-hidden="true" />
                    <h2
                      id="passthrough-utility-heading"
                      className="text-base font-semibold text-indigo-950"
                    >
                      Thu hộ Điện – Nước – Internet
                    </h2>
                  </div>
                  <p className="mt-0.5 text-xs text-indigo-800">
                    Khoản thu hộ nhà cung cấp — tách biệt hoàn toàn khỏi doanh thu BQT
                  </p>
                </div>
                <StatusBadge tone="info">Thu hộ (Pass-through)</StatusBadge>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-4">
                    <p className="text-xs font-medium text-indigo-800">Tổng tiền thu hộ</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-indigo-900">
                      {formatCurrency(summary.utilities.totalAmount)}
                    </p>
                    <p className="mt-1 text-xs text-indigo-700">Không tính vào doanh thu BQT</p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                    <p className="text-xs font-medium text-slate-500">Tổng số phiếu thu hộ</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                      {formatNumber(summary.utilities.totalCount)} phiếu
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Theo 3 trạng thái IMPORTED / BILLED / PAID
                    </p>
                  </div>
                </div>

                <div className="space-y-2" aria-label="Phân bổ thu hộ theo trạng thái">
                  {summary.utilities.byStatus.map((statusRow) => (
                    <div
                      key={statusRow.key}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <StatusBadge tone={statusRow.tone}>{statusRow.key}</StatusBadge>
                        <span className="text-slate-700">{statusRow.label}</span>
                      </div>
                      <div className="flex items-center gap-4 tabular-nums">
                        <span className="text-xs text-slate-500">
                          {formatNumber(statusRow.count)} phiếu
                        </span>
                        <span className="font-semibold text-slate-900">
                          {formatCurrency(statusRow.totalAmount)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <section
            aria-labelledby="utility-by-type-heading"
            className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
          >
            <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-4">
              <h2
                id="utility-by-type-heading"
                className="text-base font-semibold text-slate-900"
              >
                Chi tiết Thu hộ theo Loại dịch vụ
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Tổng hợp số phiếu và số tiền thu hộ tách theo Điện, Nước, Internet và từng trạng
                thái xử lý.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Loại dịch vụ</th>
                    <th className="px-4 py-3 font-semibold text-right">Số phiếu</th>
                    <th className="px-4 py-3 font-semibold text-right">IMPORTED</th>
                    <th className="px-4 py-3 font-semibold text-right">BILLED</th>
                    <th className="px-4 py-3 font-semibold text-right">PAID</th>
                    <th className="px-4 py-3 font-semibold text-right">Tổng thu hộ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.utilities.byType.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <StatusBadge tone={row.tone}>{row.key}</StatusBadge>
                          <span className="font-medium text-slate-900">{row.label}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {formatNumber(row.count)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {formatCurrency(row.importedAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-blue-700">
                        {formatCurrency(row.billedAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                        {formatCurrency(row.paidAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-slate-900">
                        {formatCurrency(row.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-slate-200 bg-slate-50/80 font-semibold text-slate-900">
                  <tr>
                    <td className="px-4 py-3">TỔNG CỘNG THU HỘ</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatNumber(
                        typeTotals.count > 0 ? typeTotals.count : summary.utilities.totalCount
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatCurrency(typeTotals.importedAmount)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-blue-800">
                      {formatCurrency(typeTotals.billedAmount)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-emerald-800">
                      {formatCurrency(typeTotals.paidAmount)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-indigo-800">
                      {formatCurrency(
                        typeTotals.totalAmount > 0
                          ? typeTotals.totalAmount
                          : summary.utilities.totalAmount
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {summary.utilities.rows.length > 0 && (
            <section
              aria-labelledby="utility-apartment-breakdown-heading"
              className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
            >
              <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-4">
                <h2
                  id="utility-apartment-breakdown-heading"
                  className="text-base font-semibold text-slate-900"
                >
                  Bảng kê Thu hộ theo Căn hộ
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Căn hộ</th>
                      <th className="px-4 py-3 font-semibold">Dịch vụ</th>
                      <th className="px-4 py-3 font-semibold">Trạng thái</th>
                      <th className="px-4 py-3 font-semibold text-right">Số tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.utilities.rows.map((item, idx) => (
                      <tr
                        key={item.id || `${item.apartmentCode || idx}-${item.utilityType || idx}`}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {item.apartmentCode || item.apartment?.code || '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{item.utilityType || '—'}</td>
                        <td className="px-4 py-3">
                          <StatusBadge tone={item.status === 'PAID' ? 'success' : 'info'}>
                            {item.status || 'IMPORTED'}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900">
                          {formatCurrency(item.amount ?? item.totalAmount ?? 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
