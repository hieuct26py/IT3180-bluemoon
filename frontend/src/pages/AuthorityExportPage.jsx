import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Code2,
  FileSpreadsheet,
  FileText,
  Home,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Table2,
  Users,
} from 'lucide-react';
import { fetchAllHouseholds, residentService } from '../services/residentService';

const RESIDENCY_STATUS_META = {
  PERMANENT: {
    label: 'Thường trú',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  TEMPORARY_RESIDENT: {
    label: 'Tạm trú',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  TEMPORARY_ABSENT: {
    label: 'Tạm vắng',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
};

const TEMP_TYPE_META = {
  TEMPORARY_RESIDENCE: {
    label: 'Tạm trú',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  TEMPORARY_ABSENCE: {
    label: 'Tạm vắng',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
};

const GENDER_LABELS = {
  MALE: 'Nam',
  FEMALE: 'Nữ',
  OTHER: 'Khác',
};

const INITIAL_FILTERS = {
  floor: '',
  householdId: '',
  residencyStatus: '',
};

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('vi-VN');
}

async function extractDownloadErrorMessage(err) {
  const fallback = 'Không thể tải xuống tệp dữ liệu cơ quan chức năng.';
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

export function AuthorityExportPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [householdsOptions, setHouseholdsOptions] = useState([]);
  const [exportData, setExportData] = useState(null);
  const [activeTab, setActiveTab] = useState('summary');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingFormat, setDownloadingFormat] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [notice, setNotice] = useState('');
  const requestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAllHouseholds({ status: 'ACTIVE' }, { isCancelled: () => cancelled })
      .then((list) => {
        if (!cancelled) {
          setHouseholdsOptions(list);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHouseholdsOptions([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadPreview = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await residentService.getAuthorityExportData(filters);
      if (requestId !== requestIdRef.current) return;
      const payload = res?.data && typeof res.data === 'object' ? res.data : null;
      setExportData(
        payload
          ? {
              generatedAt: payload.generatedAt || null,
              households: Array.isArray(payload.households) ? payload.households : [],
              temporaryResidences: Array.isArray(payload.temporaryResidences)
                ? payload.temporaryResidences
                : [],
            }
          : { generatedAt: null, households: [], temporaryResidences: [] }
      );
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(
        err?.response?.data?.error?.message ||
          'Không thể tải dữ liệu xem trước cho cơ quan chức năng.'
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [filters]);

  useEffect(() => {
    void loadPreview();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadPreview]);

  const handleFilterChange = (field, value) => {
    setNotice('');
    setDownloadError('');
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setNotice('');
    setDownloadError('');
    setFilters(INITIAL_FILTERS);
  };

  const handleDownload = async (format) => {
    if (downloadingFormat) return;
    setDownloadingFormat(format);
    setDownloadError('');
    setNotice('');
    try {
      await residentService.downloadAuthorityExport({ ...filters, format });
      if (!isMountedRef.current) return;
      setNotice(
        format === 'csv'
          ? 'Đã tải xuống tệp CSV (.csv) thành công.'
          : 'Đã tải xuống tệp Excel (.xlsx) thành công.'
      );
    } catch (err) {
      if (!isMountedRef.current) return;
      const message = await extractDownloadErrorMessage(err);
      if (!isMountedRef.current) return;
      setDownloadError(message);
    } finally {
      if (isMountedRef.current) {
        setDownloadingFormat('');
      }
    }
  };

  const households = exportData?.households ?? [];
  const temporaryResidences = exportData?.temporaryResidences ?? [];

  const residentRows = useMemo(
    () =>
      households.flatMap((household) =>
        (Array.isArray(household.residents) ? household.residents : []).map((resident) => ({
          ...resident,
          householdId: household.id,
          householdCode: household.householdCode,
          apartmentCode: household.apartment?.code || resident.household?.apartmentCode || '—',
          floor: household.apartment?.floor,
        }))
      ),
    [households]
  );

  const formattedJson = useMemo(
    () => (exportData ? JSON.stringify(exportData, null, 2) : ''),
    [exportData]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-blue-600" />
            <span>Xuất Dữ liệu Cơ quan chức năng</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Tổng hợp hồ sơ hộ khẩu đang cư trú, nhân khẩu và khai báo tạm trú / tạm vắng theo bộ lọc.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void handleDownload('xlsx')}
            disabled={Boolean(downloadingFormat)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{downloadingFormat === 'xlsx' ? 'Đang xuất Excel...' : 'Xuất Excel (.xlsx)'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownload('csv')}
            disabled={Boolean(downloadingFormat)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
          >
            <FileText className="h-4 w-4" />
            <span>{downloadingFormat === 'csv' ? 'Đang xuất CSV...' : 'Xuất CSV (.csv)'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadPreview()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới xem trước</span>
          </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
          aria-label="Lọc theo hộ khẩu"
          value={filters.householdId}
          onChange={(e) => handleFilterChange('householdId', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả hộ khẩu</option>
          {householdsOptions.map((item) => (
            <option key={item.id} value={item.id}>
              {item.householdCode}
              {item.apartment?.code ? ` — P.${item.apartment.code}` : ''}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc tình trạng cư trú"
          value={filters.residencyStatus}
          onChange={(e) => handleFilterChange('residencyStatus', e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tất cả tình trạng cư trú</option>
          {Object.entries(RESIDENCY_STATUS_META).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleResetFilters}
          className="inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Đặt lại</span>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {downloadError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{downloadError}</span>
          </div>
          <button
            type="button"
            onClick={() => setDownloadError('')}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadPreview()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-red-200 rounded-lg text-red-700 hover:bg-red-100 cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Thử lại</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Hộ khẩu hợp lệ</span>
            <Home className="h-4 w-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{households.length}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Nhân khẩu trong gói xuất</span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{residentRows.length}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Tạm trú / Tạm vắng hiệu lực</span>
            <ClipboardList className="h-4 w-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{temporaryResidences.length}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/70">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                activeTab === 'summary'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <Table2 className="h-4 w-4" />
              <span>Bảng xem trước</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('json')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                activeTab === 'json'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <Code2 className="h-4 w-4" />
              <span>Xem trước JSON</span>
            </button>
          </div>

          <p className="text-xs text-slate-500">
            Thời điểm tổng hợp: {formatDateTime(exportData?.generatedAt)}
          </p>
        </div>

        {loading ? (
          <div className="px-4 py-12 text-center text-sm text-slate-500">
            Đang tải dữ liệu xem trước...
          </div>
        ) : activeTab === 'json' ? (
          <div className="p-4">
            <pre
              aria-label="Nội dung JSON xuất cơ quan chức năng"
              className="bg-slate-900 text-slate-100 rounded-lg p-4 text-xs overflow-x-auto max-h-[32rem] overflow-y-auto font-mono"
            >
              {formattedJson}
            </pre>
          </div>
        ) : residentRows.length === 0 && temporaryResidences.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-slate-500">
            Không có dữ liệu cư trú phù hợp với bộ lọc.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            <div className="p-4 space-y-3">
              <h2 className="text-sm font-semibold text-slate-800">
                Danh sách nhân khẩu theo hộ ({residentRows.length})
              </h2>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Mã hộ</th>
                      <th className="px-4 py-2.5">Căn hộ</th>
                      <th className="px-4 py-2.5">Họ và tên</th>
                      <th className="px-4 py-2.5">CCCD</th>
                      <th className="px-4 py-2.5">Ngày sinh</th>
                      <th className="px-4 py-2.5">Giới tính</th>
                      <th className="px-4 py-2.5">Quan hệ</th>
                      <th className="px-4 py-2.5">Tình trạng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {residentRows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                          Không có nhân khẩu phù hợp.
                        </td>
                      </tr>
                    ) : (
                      residentRows.map((resident) => {
                        const statusMeta = RESIDENCY_STATUS_META[resident.residencyStatus] || {
                          label: resident.residencyStatus,
                          className: 'bg-slate-100 text-slate-700 border-slate-200',
                        };
                        return (
                          <tr key={resident.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-2.5 font-medium text-blue-600">
                              <Link
                                to={`/households/${resident.householdId}`}
                                className="hover:underline"
                              >
                                {resident.householdCode}
                              </Link>
                            </td>
                            <td className="px-4 py-2.5 text-slate-700">
                              {resident.apartmentCode}
                              {resident.floor ? ` (T.${resident.floor})` : ''}
                            </td>
                            <td className="px-4 py-2.5 font-medium text-slate-900">
                              {resident.fullName}
                            </td>
                            <td className="px-4 py-2.5 text-slate-600 font-mono text-xs">
                              {resident.cccd || '—'}
                            </td>
                            <td className="px-4 py-2.5 text-slate-600">
                              {formatDate(resident.dateOfBirth)}
                            </td>
                            <td className="px-4 py-2.5 text-slate-600">
                              {GENDER_LABELS[resident.gender] || resident.gender || '—'}
                            </td>
                            <td className="px-4 py-2.5 text-slate-600">
                              {resident.relationshipToHead || '—'}
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusMeta.className}`}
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
            </div>

            <div className="p-4 space-y-3">
              <h2 className="text-sm font-semibold text-slate-800">
                Hồ sơ Tạm trú / Tạm vắng đang hiệu lực ({temporaryResidences.length})
              </h2>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Nhân khẩu</th>
                      <th className="px-4 py-2.5">Hộ / Căn hộ</th>
                      <th className="px-4 py-2.5">Loại</th>
                      <th className="px-4 py-2.5">Thời gian</th>
                      <th className="px-4 py-2.5">Địa chỉ</th>
                      <th className="px-4 py-2.5">Lý do</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {temporaryResidences.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                          Không có khai báo tạm trú / tạm vắng đang hiệu lực.
                        </td>
                      </tr>
                    ) : (
                      temporaryResidences.map((record) => {
                        const typeMeta = TEMP_TYPE_META[record.type] || {
                          label: record.type,
                          className: 'bg-slate-100 text-slate-700 border-slate-200',
                        };
                        return (
                          <tr key={record.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-2.5 font-medium text-slate-900">
                              {record.resident?.fullName || '—'}
                            </td>
                            <td className="px-4 py-2.5 text-slate-600">
                              {record.resident?.householdCode || '—'} —{' '}
                              {record.resident?.apartmentCode || '—'}
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium border ${typeMeta.className}`}
                              >
                                {typeMeta.label}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-slate-600">
                              {formatDate(record.startDate)} →{' '}
                              {record.endDate ? formatDate(record.endDate) : 'Không thời hạn'}
                            </td>
                            <td className="px-4 py-2.5 text-slate-600">{record.address || '—'}</td>
                            <td className="px-4 py-2.5 text-slate-600">{record.reason || '—'}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
