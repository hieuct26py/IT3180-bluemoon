import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';
import { statsService } from '../services/statsService';
import { v2Service } from '../services/v2Service';

const BILLING_PERIOD_STATUS_META = {
  OPEN: {
    label: 'Đang mở thu',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  CLOSED: {
    label: 'Đã chốt kỳ',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

const EXPORT_FORMAT_OPTIONS = [
  { value: 'xlsx', label: 'Excel (.xlsx)' },
  { value: 'csv', label: 'CSV (.csv)' },
];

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

export function ReportExportPage() {
  const [billingPeriods, setBillingPeriods] = useState([]);
  const [periodsLoading, setPeriodsLoading] = useState(true);
  const [periodsError, setPeriodsError] = useState('');
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [monthlyFormat, setMonthlyFormat] = useState('xlsx');
  const [exportingMonthly, setExportingMonthly] = useState(false);
  const [monthlyError, setMonthlyError] = useState('');
  const [monthlyNotice, setMonthlyNotice] = useState('');

  const periodsRequestIdRef = useRef(0);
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
        return collected[0]?.id || '';
      });
    } catch (err) {
      if (requestId !== periodsRequestIdRef.current) return;
      setPeriodsError(
        err?.response?.data?.error?.message || 'Không thể tải danh sách kỳ thu để xuất báo cáo.'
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

  const selectedPeriod = useMemo(
    () => billingPeriods.find((period) => period.id === selectedPeriodId) || null,
    [billingPeriods, selectedPeriodId]
  );

  const handlePeriodChange = (value) => {
    setSelectedPeriodId(value);
    setMonthlyError('');
    setMonthlyNotice('');
  };

  const handleFormatChange = (value) => {
    setMonthlyFormat(value);
    setMonthlyError('');
    setMonthlyNotice('');
  };

  const handleExportMonthly = async (e) => {
    e.preventDefault();
    if (exportingMonthly || !selectedPeriodId) return;

    setExportingMonthly(true);
    setMonthlyError('');
    setMonthlyNotice('');

    try {
      await statsService.exportMonthlyReport({
        billingPeriodId: selectedPeriodId,
        format: monthlyFormat,
      });
      if (!isMountedRef.current) return;
      const periodLabel = getPeriodLabel(selectedPeriod);
      const extLabel = monthlyFormat === 'csv' ? 'CSV (.csv)' : 'Excel (.xlsx)';
      setMonthlyNotice(
        `Đã tải xuống báo cáo thu phí ${periodLabel ? `kỳ ${periodLabel} ` : ''}định dạng ${extLabel} thành công.`
      );
    } catch (err) {
      if (!isMountedRef.current) return;
      const message = await extractDownloadErrorMessage(
        err,
        'Không thể xuất báo cáo thu phí hàng tháng.'
      );
      if (!isMountedRef.current) return;
      setMonthlyError(message);
    } finally {
      if (isMountedRef.current) {
        setExportingMonthly(false);
      }
    }
  };

  const selectedStatusMeta = selectedPeriod?.status
    ? BILLING_PERIOD_STATUS_META[selectedPeriod.status] || {
        label: selectedPeriod.status,
        className: 'bg-slate-100 text-slate-700 border-slate-200',
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="h-6 w-6 text-blue-600" />
            <span>Xuất Báo cáo Excel / CSV</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Kết xuất sổ thu phí hàng tháng theo kỳ thu dưới định dạng Excel (.xlsx) hoặc CSV (.csv).
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadBillingPeriods()}
          disabled={periodsLoading}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${periodsLoading ? 'animate-spin' : ''}`} />
          <span>Làm mới kỳ thu</span>
        </button>
      </div>

      <section
        aria-labelledby="monthly-export-heading"
        className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2
              id="monthly-export-heading"
              className="text-base font-semibold text-slate-900 flex items-center gap-2"
            >
              <Calendar className="h-4 w-4 text-blue-600" />
              <span>Báo cáo Thu phí hàng tháng</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Bao gồm danh sách hóa đơn theo từng căn hộ, mã hộ, chủ hộ, các khoản thu, đã thu và còn nợ.
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {periodsLoading ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Đang tải danh sách kỳ thu...
            </div>
          ) : periodsError ? (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{periodsError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadBillingPeriods()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-red-200 rounded-lg text-red-700 hover:bg-red-100 cursor-pointer self-start sm:self-auto"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Thử lại</span>
              </button>
            </div>
          ) : billingPeriods.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Chưa có kỳ thu nào để xuất báo cáo.
            </div>
          ) : (
            <form onSubmit={handleExportMonthly} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <label
                    htmlFor="monthly-billing-period"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Kỳ thu
                  </label>
                  <select
                    id="monthly-billing-period"
                    aria-label="Chọn kỳ thu xuất báo cáo"
                    value={selectedPeriodId}
                    onChange={(e) => handlePeriodChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {billingPeriods.map((period) => (
                      <option key={period.id} value={period.id}>
                        {getPeriodLabel(period)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="monthly-export-format"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Định dạng tệp
                  </label>
                  <select
                    id="monthly-export-format"
                    aria-label="Chọn định dạng báo cáo tháng"
                    value={monthlyFormat}
                    onChange={(e) => handleFormatChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                    disabled={exportingMonthly || !selectedPeriodId}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {exportingMonthly ? 'Đang xuất báo cáo...' : 'Xuất báo cáo tháng'}
                    </span>
                  </button>
                </div>
              </div>

              {selectedPeriod && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-semibold text-slate-800">
                      {getPeriodLabel(selectedPeriod)}
                    </span>
                    {selectedStatusMeta && (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full font-medium border ${selectedStatusMeta.className}`}
                      >
                        {selectedStatusMeta.label}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <span>Hạn nộp: {formatDate(selectedPeriod.dueDate)}</span>
                    {selectedPeriod._count?.invoices !== undefined && (
                      <span>Số hóa đơn: {selectedPeriod._count.invoices}</span>
                    )}
                  </div>
                </div>
              )}

              {monthlyNotice && (
                <div
                  role="status"
                  className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{monthlyNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMonthlyNotice('')}
                    className="text-xs font-semibold underline cursor-pointer shrink-0"
                  >
                    Đóng
                  </button>
                </div>
              )}

              {monthlyError && (
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{monthlyError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMonthlyError('')}
                    className="text-xs font-semibold underline cursor-pointer shrink-0"
                  >
                    Đóng
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
