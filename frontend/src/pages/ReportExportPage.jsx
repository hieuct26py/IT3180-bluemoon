import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  HeartHandshake,
  RefreshCw,
} from 'lucide-react';
import { statsService } from '../services/statsService';
import { v2Service } from '../services/v2Service';
import { getTodayInVietnam } from '../utils/date';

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

const DEFAULT_YEAR = Number(getTodayInVietnam().slice(0, 4)) || new Date().getFullYear();
const VOLUNTARY_YEAR_OPTIONS = Array.from({ length: 5 }, (_, idx) => String(DEFAULT_YEAR - idx));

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

function buildYearDateParams(year) {
  if (!year || year === 'all') return {};
  return {
    from: `${year}-01-01`,
    to: `${year}-12-31`,
  };
}

function normalizeVoluntarySummary(raw) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const rawCampaigns = Array.isArray(raw)
    ? raw
    : Array.isArray(raw.campaigns)
      ? raw.campaigns
      : Array.isArray(raw.funds)
        ? raw.funds
        : Array.isArray(raw.items)
          ? raw.items
          : [];

  const campaigns = rawCampaigns.map((item, idx) => {
    const id = item?.feeTypeId || item?.id || item?.code || `fund-${idx}`;
    return {
      id,
      feeTypeId: item?.feeTypeId || item?.id || '',
      code: item?.code || '',
      name: item?.name || item?.feeName || item?.campaignName || item?.title || `Quỹ ${idx + 1}`,
      isActive: item?.isActive !== false,
      description: item?.description || '',
      totalAmount: toNumber(item?.totalAmount ?? item?.totalCollected ?? item?.amount, 0),
      contributionCount: toNumber(item?.contributionCount ?? item?.count, 0),
      participatingHouseholds: toNumber(
        item?.participatingHouseholds ??
          item?.householdCount ??
          item?.householdsCount ??
          item?.contributorCount,
        0
      ),
    };
  });

  const computedTotalAmount = campaigns.reduce((sum, item) => sum + item.totalAmount, 0);
  const computedTotalContributions = campaigns.reduce(
    (sum, item) => sum + item.contributionCount,
    0
  );

  return {
    totalAmount:
      raw.totalAmount !== undefined && raw.totalAmount !== null
        ? toNumber(raw.totalAmount, computedTotalAmount)
        : computedTotalAmount,
    totalContributions:
      raw.totalContributions !== undefined && raw.totalContributions !== null
        ? toNumber(raw.totalContributions, computedTotalContributions)
        : computedTotalContributions,
    campaigns,
  };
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

function getCampaignLabel(campaign) {
  if (!campaign) return '';
  if (campaign.code && campaign.name && !campaign.name.includes(campaign.code)) {
    return `${campaign.name} (${campaign.code})`;
  }
  return campaign.name || campaign.code || campaign.feeTypeId;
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

  const [voluntaryYear, setVoluntaryYear] = useState(String(DEFAULT_YEAR));
  const [selectedFeeTypeId, setSelectedFeeTypeId] = useState('');
  const [voluntaryFormat, setVoluntaryFormat] = useState('xlsx');
  const [voluntaryStats, setVoluntaryStats] = useState(null);
  const [voluntaryLoading, setVoluntaryLoading] = useState(true);
  const [voluntaryError, setVoluntaryError] = useState('');
  const [exportingVoluntary, setExportingVoluntary] = useState(false);
  const [voluntaryExportError, setVoluntaryExportError] = useState('');
  const [voluntaryNotice, setVoluntaryNotice] = useState('');

  const periodsRequestIdRef = useRef(0);
  const voluntaryRequestIdRef = useRef(0);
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

  const loadVoluntaryStats = useCallback(async (year) => {
    const requestId = ++voluntaryRequestIdRef.current;
    setVoluntaryLoading(true);
    setVoluntaryError('');

    try {
      const res = await statsService.getVoluntaryStats(buildYearDateParams(year));
      if (requestId !== voluntaryRequestIdRef.current) return;

      const normalized = normalizeVoluntarySummary(res?.data);
      setVoluntaryStats(normalized || { totalAmount: 0, totalContributions: 0, campaigns: [] });
      setSelectedFeeTypeId((prev) => {
        if (!prev) return '';
        const campaigns = normalized?.campaigns || [];
        return campaigns.some((item) => item.feeTypeId === prev) ? prev : '';
      });
    } catch (err) {
      if (requestId !== voluntaryRequestIdRef.current) return;
      setVoluntaryStats(null);
      setSelectedFeeTypeId('');
      setVoluntaryError(
        err?.response?.data?.error?.message || 'Không thể tải thống kê quỹ tự nguyện.'
      );
    } finally {
      if (requestId === voluntaryRequestIdRef.current) {
        setVoluntaryLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadVoluntaryStats(voluntaryYear);
    return () => {
      voluntaryRequestIdRef.current += 1;
    };
  }, [loadVoluntaryStats, voluntaryYear]);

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

  const handleVoluntaryYearChange = (value) => {
    setVoluntaryYear(value);
    setVoluntaryExportError('');
    setVoluntaryNotice('');
  };

  const handleVoluntaryFeeTypeChange = (value) => {
    setSelectedFeeTypeId(value);
    setVoluntaryExportError('');
    setVoluntaryNotice('');
  };

  const handleVoluntaryFormatChange = (value) => {
    setVoluntaryFormat(value);
    setVoluntaryExportError('');
    setVoluntaryNotice('');
  };

  const voluntaryCampaigns = useMemo(
    () => voluntaryStats?.campaigns || [],
    [voluntaryStats?.campaigns]
  );

  const effectiveFeeTypeId = useMemo(() => {
    if (!selectedFeeTypeId) return '';
    return voluntaryCampaigns.some((item) => item.feeTypeId === selectedFeeTypeId)
      ? selectedFeeTypeId
      : '';
  }, [selectedFeeTypeId, voluntaryCampaigns]);

  const handleExportVoluntary = async (e) => {
    e.preventDefault();
    if (exportingVoluntary || voluntaryLoading || voluntaryError) return;

    setExportingVoluntary(true);
    setVoluntaryExportError('');
    setVoluntaryNotice('');

    try {
      await statsService.exportVoluntaryReport({
        ...buildYearDateParams(voluntaryYear),
        ...(effectiveFeeTypeId ? { feeTypeId: effectiveFeeTypeId } : {}),
        format: voluntaryFormat,
      });
      if (!isMountedRef.current) return;
      const extLabel = voluntaryFormat === 'csv' ? 'CSV (.csv)' : 'Excel (.xlsx)';
      const scopeLabel = voluntaryYear === 'all' ? 'tất cả các năm' : `năm ${voluntaryYear}`;
      setVoluntaryNotice(
        `Đã tải xuống sổ góp quỹ tự nguyện (${scopeLabel}) định dạng ${extLabel} thành công.`
      );
    } catch (err) {
      if (!isMountedRef.current) return;
      const message = await extractDownloadErrorMessage(
        err,
        'Không thể xuất báo cáo quỹ tự nguyện.'
      );
      if (!isMountedRef.current) return;
      setVoluntaryExportError(message);
    } finally {
      if (isMountedRef.current) {
        setExportingVoluntary(false);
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
            Kết xuất sổ thu phí hàng tháng và sổ góp quỹ tự nguyện (Hình 1-1) dưới định dạng Excel (.xlsx) hoặc CSV (.csv).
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
                  className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex flex-wrap items-center justify-between gap-3"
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
                  className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex flex-wrap items-center justify-between gap-3"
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

      <section
        aria-labelledby="voluntary-export-heading"
        className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2
              id="voluntary-export-heading"
              className="text-base font-semibold text-slate-900 flex items-center gap-2"
            >
              <HeartHandshake className="h-4 w-4 text-indigo-600" />
              <span>Quỹ Tự nguyện &amp; Xuất Sổ góp quỹ (Hình 1-1)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tổng hợp đóng góp các quỹ tự nguyện (chỉ tính phiếu COMPLETED) và xuất biểu mẫu STT, Căn hộ/Chủ hộ, từng quỹ, Tổng cộng, Ký nhận.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadVoluntaryStats(voluntaryYear)}
            disabled={voluntaryLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${voluntaryLoading ? 'animate-spin' : ''}`} />
            <span>Làm mới quỹ tự nguyện</span>
          </button>
        </div>

        <div className="p-5 space-y-5">
          <form onSubmit={handleExportVoluntary} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <div>
                <label
                  htmlFor="voluntary-year"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Năm thống kê
                </label>
                <select
                  id="voluntary-year"
                  aria-label="Chọn năm thống kê quỹ tự nguyện"
                  value={voluntaryYear}
                  onChange={(e) => handleVoluntaryYearChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {VOLUNTARY_YEAR_OPTIONS.map((yearOpt) => (
                    <option key={yearOpt} value={yearOpt}>
                      Năm {yearOpt}
                    </option>
                  ))}
                  <option value="all">Tất cả các năm</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="voluntary-fee-type"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Quỹ tự nguyện
                </label>
                <select
                  id="voluntary-fee-type"
                  aria-label="Chọn quỹ tự nguyện cần xuất"
                  value={effectiveFeeTypeId}
                  onChange={(e) => handleVoluntaryFeeTypeChange(e.target.value)}
                  disabled={voluntaryLoading || Boolean(voluntaryError)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 disabled:opacity-60"
                >
                  <option value="">Tất cả các quỹ</option>
                  {voluntaryCampaigns
                    .filter((campaign) => Boolean(campaign.feeTypeId))
                    .map((campaign) => (
                      <option key={campaign.id} value={campaign.feeTypeId}>
                        {getCampaignLabel(campaign)}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="voluntary-export-format"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Định dạng tệp
                </label>
                <select
                  id="voluntary-export-format"
                  aria-label="Chọn định dạng báo cáo quỹ tự nguyện"
                  value={voluntaryFormat}
                  onChange={(e) => handleVoluntaryFormatChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                  disabled={exportingVoluntary || voluntaryLoading || Boolean(voluntaryError)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {exportingVoluntary ? 'Đang xuất sổ quỹ...' : 'Xuất sổ quỹ tự nguyện'}
                  </span>
                </button>
              </div>
            </div>

            {voluntaryNotice && (
              <div
                role="status"
                className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{voluntaryNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setVoluntaryNotice('')}
                  className="text-xs font-semibold underline cursor-pointer shrink-0"
                >
                  Đóng
                </button>
              </div>
            )}

            {voluntaryExportError && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{voluntaryExportError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setVoluntaryExportError('')}
                  className="text-xs font-semibold underline cursor-pointer shrink-0"
                >
                  Đóng
                </button>
              </div>
            )}
          </form>

          {voluntaryLoading ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Đang tải thống kê quỹ tự nguyện...
            </div>
          ) : voluntaryError ? (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{voluntaryError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadVoluntaryStats(voluntaryYear)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-red-200 rounded-lg text-red-700 hover:bg-red-100 cursor-pointer self-start sm:self-auto"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Thử lại thống kê quỹ</span>
              </button>
            </div>
          ) : voluntaryCampaigns.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
              {voluntaryYear === 'all'
                ? 'Chưa có dữ liệu đóng góp quỹ tự nguyện.'
                : `Chưa có dữ liệu quỹ tự nguyện cho năm ${voluntaryYear}.`}
            </div>
          ) : (
            <div className="space-y-4">
              <div
                aria-label="Tóm tắt quỹ tự nguyện"
                className="grid grid-cols-1 sm:grid-cols-3 gap-4"
              >
                <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-medium text-slate-500">Tổng tiền quỹ tự nguyện</p>
                  <p className="text-xl font-bold text-indigo-700 mt-1">
                    {formatCurrency(voluntaryStats.totalAmount)}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-medium text-slate-500">Tổng lượt đóng góp</p>
                  <p className="text-xl font-bold text-slate-900 mt-1">
                    {formatNumber(voluntaryStats.totalContributions)}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-medium text-slate-500">Số quỹ đang thống kê</p>
                  <p className="text-xl font-bold text-slate-900 mt-1">
                    {formatNumber(voluntaryCampaigns.length)}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-semibold w-14">STT</th>
                      <th className="px-4 py-3 font-semibold">Tên quỹ tự nguyện</th>
                      <th className="px-4 py-3 font-semibold">Trạng thái</th>
                      <th className="px-4 py-3 font-semibold text-right">Số hộ tham gia</th>
                      <th className="px-4 py-3 font-semibold text-right">Số lượt góp</th>
                      <th className="px-4 py-3 font-semibold text-right">Tổng đã thu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {voluntaryCampaigns.map((campaign, index) => (
                      <tr key={campaign.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-slate-500">{index + 1}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{campaign.name}</div>
                          {campaign.code && (
                            <div className="text-xs text-slate-500 font-mono">{campaign.code}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                              campaign.isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {campaign.isActive ? 'Đang mở' : 'Đã đóng'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                          {formatNumber(campaign.participatingHouseholds)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                          {formatNumber(campaign.contributionCount)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-indigo-700 whitespace-nowrap">
                          {formatCurrency(campaign.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                    <tr>
                      <td colSpan={4} className="px-4 py-3">
                        TỔNG CỘNG
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {formatNumber(voluntaryStats.totalContributions)}
                      </td>
                      <td className="px-4 py-3 text-right text-indigo-700 whitespace-nowrap">
                        {formatCurrency(voluntaryStats.totalAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
