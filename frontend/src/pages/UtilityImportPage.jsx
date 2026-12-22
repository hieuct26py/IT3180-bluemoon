import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  Lock,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { v2Service } from '../services/v2Service';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB, khớp multipartParser ở backend
const ALLOWED_EXTENSIONS = ['.xlsx', '.csv'];

const PERIOD_STATUS_META = {
  OPEN: { label: 'Đang mở thu', tone: 'info' },
  CLOSED: { label: 'Đã chốt sổ', tone: 'neutral' },
};

const UTILITY_TYPE_META = {
  ELECTRICITY: { label: 'Tiền điện', tone: 'warning' },
  WATER: { label: 'Tiền nước', tone: 'info' },
  INTERNET: { label: 'Internet', tone: 'neutral' },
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

function formatFileSize(bytes) {
  const size = toNumber(bytes, 0);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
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

function hasSupportedExtension(fileName = '') {
  const lower = String(fileName).toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

async function extractErrorMessage(err, fallback) {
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

function SummaryKpiCard({ title, value, subtitle, tone = 'slate' }) {
  const toneClasses = {
    blue: 'border-blue-200 bg-blue-50/40 text-blue-900',
    emerald: 'border-emerald-200 bg-emerald-50/40 text-emerald-900',
    red: 'border-red-200 bg-red-50/40 text-red-900',
    slate: 'border-slate-200 bg-white text-slate-900',
  };

  return (
    <div className={`rounded-xl border p-4 shadow-xs ${toneClasses[tone] || toneClasses.slate}`}>
      <p className="text-xs font-medium text-slate-500">{title}</p>
      <p className="mt-1 text-xl font-bold tabular-nums break-words">{value}</p>
      {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
}

export function UtilityImportPage() {
  const [billingPeriods, setBillingPeriods] = useState([]);
  const [periodsLoading, setPeriodsLoading] = useState(true);
  const [periodsError, setPeriodsError] = useState('');
  const [selectedPeriodId, setSelectedPeriodId] = useState('');

  const [downloadingFormat, setDownloadingFormat] = useState('');
  const [templateError, setTemplateError] = useState('');
  const [templateNotice, setTemplateNotice] = useState('');

  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [previewResult, setPreviewResult] = useState(null);
  const [previewPeriodId, setPreviewPeriodId] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [commitError, setCommitError] = useState('');
  const [commitResult, setCommitResult] = useState(null);

  const fileInputRef = useRef(null);
  const periodsRequestIdRef = useRef(0);
  const previewRequestIdRef = useRef(0);
  const committingRef = useRef(false);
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

  useEffect(() => {
    void loadBillingPeriods();
    return () => {
      periodsRequestIdRef.current += 1;
      previewRequestIdRef.current += 1;
    };
  }, [loadBillingPeriods]);

  const selectedPeriod = useMemo(
    () => billingPeriods.find((period) => period.id === selectedPeriodId) || null,
    [billingPeriods, selectedPeriodId]
  );

  const isPeriodClosed = selectedPeriod?.status === 'CLOSED';
  const periodStatusMeta = selectedPeriod
    ? PERIOD_STATUS_META[selectedPeriod.status] || {
        label: selectedPeriod.status,
        tone: 'neutral',
      }
    : null;

  const resetPreviewAndCommit = () => {
    previewRequestIdRef.current += 1;
    setPreviewing(false);
    setPreviewResult(null);
    setPreviewPeriodId('');
    setPreviewError('');
    setSkipDuplicates(false);
    setCommitError('');
    setCommitResult(null);
    setConfirmOpen(false);
  };

  const handlePeriodChange = (nextPeriodId) => {
    setSelectedPeriodId(nextPeriodId);
    resetPreviewAndCommit();
  };

  const handleDownloadTemplate = async (format) => {
    if (downloadingFormat) return;
    setDownloadingFormat(format);
    setTemplateError('');
    setTemplateNotice('');
    try {
      await v2Service.downloadUtilityTemplate(format);
      if (!isMountedRef.current) return;
      setTemplateNotice(
        `Đã tải xuống file mẫu bảng kê thu hộ định dạng ${format === 'csv' ? 'CSV (.csv)' : 'Excel (.xlsx)'}.`
      );
    } catch (err) {
      if (!isMountedRef.current) return;
      const message = await extractErrorMessage(
        err,
        'Không thể tải file mẫu bảng kê thu hộ. Vui lòng thử lại.'
      );
      if (!isMountedRef.current) return;
      setTemplateError(message);
    } finally {
      if (isMountedRef.current) {
        setDownloadingFormat('');
      }
    }
  };

  const applySelectedFile = (file) => {
    if (!file) return;
    setFileError('');
    resetPreviewAndCommit();

    if (!hasSupportedExtension(file.name)) {
      setSelectedFile(null);
      setFileError('Định dạng file không được hỗ trợ. Vui lòng chọn file .xlsx hoặc .csv.');
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setFileError('File tải lên đang trống (0 B). Vui lòng kiểm tra lại.');
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setSelectedFile(null);
      setFileError('Kích thước file vượt quá giới hạn tối đa 5 MB.');
      return;
    }

    setSelectedFile(file);
  };

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      applySelectedFile(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      applySelectedFile(file);
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setFileError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    resetPreviewAndCommit();
  };

  const handlePreview = async (event) => {
    event.preventDefault();
    if (!selectedPeriodId || !selectedFile || previewing || committingRef.current) return;

    const requestId = ++previewRequestIdRef.current;
    const targetPeriodId = selectedPeriodId;
    setPreviewing(true);
    setPreviewResult(null);
    setPreviewPeriodId('');
    setPreviewError('');
    setCommitError('');
    setCommitResult(null);
    setConfirmOpen(false);
    setSkipDuplicates(false);

    try {
      const formData = new FormData();
      formData.append('billingPeriodId', targetPeriodId);
      formData.append('file', selectedFile);

      const res = await v2Service.previewUtilityImport(formData);
      if (requestId !== previewRequestIdRef.current || !isMountedRef.current) return;

      const data = res?.data || null;
      const refreshedPeriod = data?.billingPeriod;
      if (refreshedPeriod?.id) {
        setBillingPeriods((prev) =>
          prev.map((period) =>
            period.id === refreshedPeriod.id
              ? {
                  ...period,
                  ...refreshedPeriod,
                  _count: refreshedPeriod._count ?? period._count,
                }
              : period
          )
        );
      }
      setPreviewResult(data);
      setPreviewPeriodId(refreshedPeriod?.id || targetPeriodId);
    } catch (err) {
      if (requestId !== previewRequestIdRef.current || !isMountedRef.current) return;
      setPreviewResult(null);
      setPreviewPeriodId('');
      setPreviewError(
        err?.response?.data?.error?.message ||
          'Không thể kiểm tra dữ liệu bảng kê thu hộ. Vui lòng kiểm tra định dạng file.'
      );
    } finally {
      if (requestId === previewRequestIdRef.current && isMountedRef.current) {
        setPreviewing(false);
      }
    }
  };

  const previewStats = useMemo(() => {
    const rows = Array.isArray(previewResult?.rows) ? previewResult.rows : [];
    const validRows = Array.isArray(previewResult?.validRows)
      ? previewResult.validRows
      : rows.filter((row) => row?.isValid);
    const errors = Array.isArray(previewResult?.errors) ? previewResult.errors : [];

    const totalRows = toNumber(previewResult?.totalRows, rows.length);
    const validCount = toNumber(previewResult?.validCount, validRows.length);
    const errorCount = toNumber(
      previewResult?.errorCount,
      errors.length || rows.filter((row) => !row?.isValid).length
    );

    const invalidRows = rows.filter((row) => !row?.isValid);
    const duplicateRows = invalidRows.filter((row) => row?.duplicate);
    const nonDuplicateErrors = invalidRows.filter((row) => !row?.duplicate);
    const hasBlockingErrors = skipDuplicates
      ? nonDuplicateErrors.length > 0 || (errors.length > 0 && invalidRows.length === 0)
      : errorCount > 0 || invalidRows.length > 0;

    const totalValidAmount = validRows.reduce((sum, row) => sum + toNumber(row?.amount, 0), 0);

    const errorTableRows =
      errors.length > 0
        ? errors.map((item, idx) => {
            const matchedRow = rows.find((r) => r.rowNumber === item.rowNumber);
            return {
              key: `${item.rowNumber ?? idx}-${item.apartmentCode ?? ''}-${item.utilityType ?? ''}`,
              rowNumber: item.rowNumber ?? idx + 1,
              apartmentCode: item.apartmentCode || '—',
              utilityType: item.utilityType || '—',
              duplicate: Boolean(matchedRow?.duplicate),
              messages: Array.isArray(item.messages)
                ? item.messages
                : Array.isArray(matchedRow?.errors)
                  ? matchedRow.errors
                  : ['Dữ liệu không hợp lệ'],
            };
          })
        : invalidRows.map((row, idx) => ({
            key: `${row.rowNumber ?? idx}-${row.apartmentCode ?? ''}-${row.utilityType ?? ''}`,
            rowNumber: row.rowNumber ?? idx + 1,
            apartmentCode: row.apartmentCode || '—',
            utilityType: row.utilityType || '—',
            duplicate: Boolean(row.duplicate),
            messages:
              Array.isArray(row.errors) && row.errors.length > 0
                ? row.errors
                : ['Dữ liệu không hợp lệ'],
          }));

    return {
      rows,
      validRows,
      totalRows,
      validCount,
      errorCount,
      duplicateCount: duplicateRows.length,
      nonDuplicateErrorCount: nonDuplicateErrors.length,
      hasBlockingErrors,
      totalValidAmount,
      errorTableRows,
    };
  }, [previewResult, skipDuplicates]);

  const canCommit =
    Boolean(previewResult) &&
    !previewing &&
    previewStats.validCount > 0 &&
    !previewStats.hasBlockingErrors &&
    !isPeriodClosed &&
    !committing &&
    !commitResult &&
    previewPeriodId === selectedPeriodId;

  const openConfirmDialog = () => {
    if (!canCommit || committingRef.current) return;
    setCommitError('');
    setConfirmOpen(true);
  };

  const closeConfirmDialog = () => {
    if (committingRef.current) return;
    setConfirmOpen(false);
    setCommitError('');
  };

  const handleConfirmCommit = async () => {
    if (!canCommit || committingRef.current) return;

    committingRef.current = true;
    setCommitting(true);
    setCommitError('');

    try {
      const sourceRows = skipDuplicates
        ? previewStats.rows.filter(
            (row) =>
              row?.isValid ||
              (row?.duplicate && row?.apartmentCode && row?.utilityType && row?.amount !== null)
          )
        : previewStats.validRows;

      const payloadRows = sourceRows.map((row) => ({
        rowNumber: row.rowNumber,
        apartmentCode: row.apartmentCode,
        utilityType: row.utilityType,
        oldIndex: row.oldIndex ?? null,
        newIndex: row.newIndex ?? null,
        amount: toNumber(row.amount, 0),
      }));

      const res = await v2Service.commitUtilityImport({
        billingPeriodId: previewPeriodId || selectedPeriodId,
        rows: payloadRows,
        skipDuplicates,
      });

      if (!isMountedRef.current) return;
      setCommitResult(res?.data || {});
      setConfirmOpen(false);
    } catch (err) {
      if (!isMountedRef.current) return;
      setCommitError(
        err?.response?.data?.error?.message ||
          'Không thể phát hành bảng kê thu hộ. Vui lòng kiểm tra lại dữ liệu.'
      );
    } finally {
      committingRef.current = false;
      if (isMountedRef.current) {
        setCommitting(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <FileUp className="h-6 w-6 text-blue-600" aria-hidden="true" />
            <span>Import Thu hộ Điện - Nước - Internet</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tải file mẫu, kiểm tra dữ liệu từng dòng trước khi ghi nhận vào kỳ thu và hóa đơn căn hộ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void handleDownloadTemplate('xlsx')}
            disabled={Boolean(downloadingFormat)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Download className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>
              {downloadingFormat === 'xlsx' ? 'Đang tải mẫu Excel...' : 'Tải mẫu Excel (.xlsx)'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadTemplate('csv')}
            disabled={Boolean(downloadingFormat)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <span>
              {downloadingFormat === 'csv' ? 'Đang tải mẫu CSV...' : 'Tải mẫu CSV (.csv)'}
            </span>
          </button>
        </div>
      </div>

      {templateError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {templateError}
          </span>
          <button
            type="button"
            onClick={() => setTemplateError('')}
            aria-label="Đóng thông báo lỗi tải mẫu"
            className="rounded p-1 hover:bg-red-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {templateNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {templateNotice}
          </span>
          <button
            type="button"
            onClick={() => setTemplateNotice('')}
            aria-label="Đóng thông báo tải mẫu"
            className="rounded p-1 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-md space-y-1.5">
            <label
              htmlFor="utility-import-period"
              className="flex items-center gap-1.5 text-sm font-medium text-slate-700"
            >
              <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>Kỳ thu tháng áp dụng</span>
            </label>
            <select
              id="utility-import-period"
              aria-label="Kỳ thu tháng áp dụng"
              value={selectedPeriodId}
              disabled={periodsLoading || billingPeriods.length === 0 || committing}
              onChange={(e) => handlePeriodChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
            >
              {billingPeriods.length === 0 ? (
                <option value="">
                  {periodsLoading ? 'Đang tải kỳ thu...' : 'Chưa có kỳ thu nào'}
                </option>
              ) : (
                billingPeriods.map((period) => (
                  <option key={period.id} value={period.id}>
                    {getPeriodLabel(period)}
                  </option>
                ))
              )}
            </select>
          </div>

          {selectedPeriod && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              {periodStatusMeta && (
                <StatusBadge tone={periodStatusMeta.tone}>{periodStatusMeta.label}</StatusBadge>
              )}
              <span>Hạn thu: {formatDate(selectedPeriod.dueDate)}</span>
              {selectedPeriod._count?.utilityBills !== undefined && (
                <span>• Đã import: {formatNumber(selectedPeriod._count.utilityBills)} phiếu</span>
              )}
            </div>
          )}
        </div>

        {periodsError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {periodsError}
            </span>
            <button
              type="button"
              onClick={() => void loadBillingPeriods()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          </div>
        )}

        {isPeriodClosed && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Kỳ thu này đã chốt sổ. Bạn vẫn có thể xem trước để kiểm tra file nhưng không thể phát
              hành khoản thu hộ mới vào kỳ đã đóng.
            </span>
          </div>
        )}

        <form onSubmit={handlePreview} className="space-y-4">
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              isDragging
                ? 'border-blue-500 bg-blue-50/70'
                : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
            }`}
          >
            <input
              ref={fileInputRef}
              id="utility-import-file"
              type="file"
              accept=".xlsx,.csv"
              onChange={handleFileInputChange}
              className="sr-only"
              aria-label="Chọn file bảng kê thu hộ"
            />

            <Upload className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-900">
              Kéo thả file Excel (.xlsx) hoặc CSV (.csv) vào đây
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Cột chuẩn: <code className="rounded bg-slate-200/70 px-1">apartmentCode</code>,{' '}
              <code className="rounded bg-slate-200/70 px-1">utilityType</code> (ELECTRICITY | WATER
              | INTERNET), <code className="rounded bg-slate-200/70 px-1">oldIndex</code>,{' '}
              <code className="rounded bg-slate-200/70 px-1">newIndex</code>,{' '}
              <code className="rounded bg-slate-200/70 px-1">amount</code> • Tối đa 5 MB
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <label
                htmlFor="utility-import-file"
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <span>{selectedFile ? 'Chọn file khác' : 'Chọn file từ máy'}</span>
              </label>
            </div>
          </div>

          {selectedFile && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileSpreadsheet className="h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{selectedFile.name}</p>
                  <p className="text-xs text-slate-500">{formatFileSize(selectedFile.size)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClearFile}
                disabled={previewing || committing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bỏ chọn</span>
              </button>
            </div>
          )}

          {fileError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{fileError}</span>
            </div>
          )}

          {previewError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{previewError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="submit"
              disabled={!selectedPeriodId || !selectedFile || periodsLoading || previewing || committing}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${previewing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{previewing ? 'Đang kiểm tra dữ liệu...' : 'Kiểm tra & Xem trước'}</span>
            </button>
          </div>
        </form>
      </section>

      {commitResult && (
        <section
          role="status"
          aria-label="Kết quả phát hành bảng kê thu hộ"
          className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-emerald-950">
                  Phát hành bảng kê thu hộ thành công
                </h2>
                <p className="mt-0.5 text-sm text-emerald-800">
                  Kỳ thu{' '}
                  <strong>
                    {getPeriodLabel(commitResult.billingPeriod || selectedPeriod)}
                  </strong>{' '}
                  đã ghi nhận {formatNumber(commitResult.committedCount)} khoản thu hộ và cập nhật{' '}
                  {formatNumber(commitResult.affectedInvoices)} hóa đơn.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <Link
                to="/utilities/reconciliation"
                className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
              >
                Xem đối soát thu hộ
              </Link>
              <button
                type="button"
                onClick={handleClearFile}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Import bảng kê khác
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryKpiCard
              title="Bản ghi đã phát hành"
              value={formatNumber(commitResult.committedCount)}
              tone="emerald"
            />
            <SummaryKpiCard
              title="Bản ghi trùng đã bỏ qua"
              value={formatNumber(commitResult.skippedDuplicates)}
              tone="slate"
            />
            <SummaryKpiCard
              title="Hóa đơn ảnh hưởng"
              value={formatNumber(commitResult.affectedInvoices)}
              tone="blue"
            />
            <SummaryKpiCard
              title="Tổng tiền thu hộ đã ghi nhận"
              value={formatCurrency(commitResult.totalUtilityAmount)}
              tone="emerald"
            />
          </div>
        </section>
      )}

      {previewResult && (
        <section aria-label="Kết quả kiểm tra xem trước" className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryKpiCard
              title="Tổng số dòng đọc được"
              value={formatNumber(previewStats.totalRows)}
              subtitle={
                previewResult.billingPeriod
                  ? `Kỳ ${getPeriodLabel(previewResult.billingPeriod)}`
                  : undefined
              }
              tone="slate"
            />
            <SummaryKpiCard
              title="Dòng hợp lệ"
              value={formatNumber(previewStats.validCount)}
              tone="emerald"
            />
            <SummaryKpiCard
              title="Dòng lỗi / trùng lặp"
              value={formatNumber(previewStats.errorCount)}
              subtitle={
                previewStats.duplicateCount > 0
                  ? `${formatNumber(previewStats.duplicateCount)} dòng trùng`
                  : undefined
              }
              tone={previewStats.errorCount > 0 ? 'red' : 'slate'}
            />
            <SummaryKpiCard
              title="Tổng tiền dòng hợp lệ"
              value={formatCurrency(previewStats.totalValidAmount)}
              tone="blue"
            />
          </div>

          {previewStats.errorTableRows.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-red-200 bg-white shadow-xs">
              <div className="flex flex-col gap-3 border-b border-red-100 bg-red-50/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold text-red-900">
                    <AlertTriangle className="h-5 w-5 text-red-600" aria-hidden="true" />
                    <span>Chi tiết lỗi kiểm tra từng dòng ({previewStats.errorTableRows.length})</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-red-700">
                    Vui lòng xử lý các dòng lỗi bên dưới trong file gốc trước khi phát hành bảng kê.
                  </p>
                </div>

                {previewStats.duplicateCount > 0 && previewStats.nonDuplicateErrorCount === 0 && (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                    <input
                      type="checkbox"
                      checked={skipDuplicates}
                      onChange={(e) => setSkipDuplicates(e.target.checked)}
                      className="h-4 w-4 rounded border-amber-400 text-blue-600"
                    />
                    <span>Bỏ qua {previewStats.duplicateCount} dòng trùng lặp khi phát hành</span>
                  </label>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Dòng
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Mã căn hộ
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Dịch vụ
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Phân loại
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Chi tiết lỗi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewStats.errorTableRows.map((errRow) => (
                      <tr key={errRow.key} className="hover:bg-red-50/30">
                        <td className="px-4 py-3 font-medium tabular-nums text-slate-900">
                          {errRow.rowNumber}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {errRow.apartmentCode}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{errRow.utilityType}</td>
                        <td className="px-4 py-3">
                          <StatusBadge tone={errRow.duplicate ? 'warning' : 'danger'}>
                            {errRow.duplicate ? 'Trùng lặp' : 'Lỗi dữ liệu'}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 text-red-700">
                          <ul className="list-disc space-y-0.5 pl-4">
                            {errRow.messages.map((msg, msgIdx) => (
                              <li key={msgIdx}>{msg}</li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Bảng xem trước dữ liệu import
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Chỉ phát hành được khi có ít nhất 1 dòng hợp lệ và không còn lỗi chặn.
                </p>
              </div>

              <button
                type="button"
                onClick={openConfirmDialog}
                disabled={!canCommit}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Xác nhận phát hành thu hộ</span>
              </button>
            </div>

            {previewStats.rows.length === 0 ? (
              <EmptyState title="Không có dòng dữ liệu nào trong kết quả xem trước" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Dòng
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Căn hộ
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Hộ khẩu
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Dịch vụ
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Chỉ số cũ
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Chỉ số mới
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Số tiền thu hộ
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Trạng thái
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewStats.rows.map((row, idx) => {
                      const typeMeta = UTILITY_TYPE_META[row.utilityType] || {
                        label: row.utilityType || '—',
                        tone: 'neutral',
                      };
                      return (
                        <tr
                          key={`${row.rowNumber ?? idx}-${row.apartmentCode ?? ''}-${row.utilityType ?? ''}`}
                          className={row.isValid ? 'hover:bg-slate-50' : 'bg-red-50/30'}
                        >
                          <td className="px-4 py-3 tabular-nums text-slate-700">
                            {row.rowNumber ?? idx + 1}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {row.apartmentCode || '—'}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {row.household?.householdCode || '—'}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge tone={typeMeta.tone}>{typeMeta.label}</StatusBadge>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                            {row.oldIndex !== null && row.oldIndex !== undefined
                              ? formatNumber(row.oldIndex)
                              : '—'}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                            {row.newIndex !== null && row.newIndex !== undefined
                              ? formatNumber(row.newIndex)
                              : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-medium tabular-nums text-slate-900">
                            {row.amount !== null && row.amount !== undefined
                              ? formatCurrency(row.amount)
                              : '—'}
                          </td>
                          <td className="px-4 py-3">
                            {row.isValid ? (
                              <StatusBadge tone="success">Hợp lệ</StatusBadge>
                            ) : row.duplicate ? (
                              <StatusBadge tone="warning">
                                {skipDuplicates ? 'Sẽ bỏ qua (trùng)' : 'Trùng lặp'}
                              </StatusBadge>
                            ) : (
                              <StatusBadge tone="danger">Lỗi</StatusBadge>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-utility-import-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h2
                id="confirm-utility-import-title"
                className="text-lg font-semibold text-slate-900"
              >
                Xác nhận phát hành bảng kê thu hộ
              </h2>
              <button
                type="button"
                onClick={closeConfirmDialog}
                disabled={committing}
                aria-label="Đóng hộp thoại xác nhận"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2 text-sm text-slate-700">
              <p>
                Bạn sắp ghi nhận <strong>{formatNumber(previewStats.validCount)}</strong> khoản thu
                hộ vào kỳ thu <strong>{getPeriodLabel(selectedPeriod)}</strong>.
              </p>
              <p>
                Tổng số tiền thu hộ phát hành:{' '}
                <strong className="text-slate-900">
                  {formatCurrency(previewStats.totalValidAmount)}
                </strong>
              </p>
              {skipDuplicates && previewStats.duplicateCount > 0 && (
                <p className="text-xs text-amber-800">
                  Hệ thống sẽ bỏ qua {formatNumber(previewStats.duplicateCount)} dòng đã tồn tại
                  trong kỳ thu này.
                </p>
              )}
            </div>

            {commitError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{commitError}</span>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeConfirmDialog}
                disabled={committing}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCommit()}
                disabled={committing}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>{committing ? 'Đang phát hành...' : 'Xác nhận phát hành'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default UtilityImportPage;
