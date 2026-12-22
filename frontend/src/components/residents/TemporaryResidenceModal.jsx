import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { residentService } from '../../services/residentService';
import { getTodayInVietnam } from '../../utils/date';

const TYPE_OPTIONS = [
  { value: 'TEMPORARY_RESIDENCE', label: 'Tạm trú (TEMPORARY_RESIDENCE)' },
  { value: 'TEMPORARY_ABSENCE', label: 'Tạm vắng (TEMPORARY_ABSENCE)' },
];

const END_STATUS_OPTIONS = [
  { value: 'EXPIRED', label: 'Đã hết hạn (EXPIRED)' },
  { value: 'CANCELLED', label: 'Hủy khai báo (CANCELLED)' },
];

function toDateInput(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : getTodayInVietnam(date);
}

async function fetchAllActiveResidents(isCancelled) {
  const firstPage = await residentService.getResidents({ isActive: 'true', page: 1, limit: 100 });
  if (isCancelled()) return [];

  const collected = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
  const totalPages = Math.max(1, Number(firstPage?.meta?.totalPages) || 1);

  for (let page = 2; page <= totalPages; page += 1) {
    if (isCancelled()) return [];
    const nextPage = await residentService.getResidents({ isActive: 'true', page, limit: 100 });
    if (isCancelled()) return [];
    if (Array.isArray(nextPage?.data)) {
      collected.push(...nextPage.data);
    }
  }

  return collected;
}

function extractApiError(err, fallback) {
  const apiError = err?.response?.data?.error;
  if (!apiError) return fallback;
  const fieldErrors = apiError.details?.fieldErrors;
  if (fieldErrors && typeof fieldErrors === 'object') {
    const firstMessages = Object.values(fieldErrors).flat().filter(Boolean);
    if (firstMessages.length > 0) {
      return `${apiError.message || fallback}: ${firstMessages[0]}`;
    }
  }
  return apiError.message || fallback;
}

function buildInitialForm(mode, record) {
  if (mode === 'renew' && record) {
    return {
      residentId: record.resident?.id || '',
      type: record.type || 'TEMPORARY_RESIDENCE',
      startDate: toDateInput(record.startDate),
      endDate: toDateInput(record.endDate),
      address: record.address || '',
      reason: record.reason || '',
      status: 'EXPIRED',
    };
  }

  if (mode === 'status' && record) {
    return {
      residentId: record.resident?.id || '',
      type: record.type || 'TEMPORARY_RESIDENCE',
      startDate: toDateInput(record.startDate),
      endDate: toDateInput(record.endDate),
      address: record.address || '',
      reason: record.reason || '',
      status: 'EXPIRED',
    };
  }

  return {
    residentId: '',
    type: 'TEMPORARY_RESIDENCE',
    startDate: getTodayInVietnam(),
    endDate: '',
    address: '',
    reason: '',
    status: 'EXPIRED',
  };
}

export function TemporaryResidenceModal({
  isOpen,
  mode = 'create',
  record = null,
  onClose,
  onSuccess,
}) {
  const [form, setForm] = useState(() => buildInitialForm(mode, record));
  const [residents, setResidents] = useState([]);
  const [loadingResidents, setLoadingResidents] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isRenew = mode === 'renew';
  const isStatus = mode === 'status';
  const isCreate = !isRenew && !isStatus;

  useEffect(() => {
    if (!isOpen) return;
    setForm(buildInitialForm(mode, record));
    setError('');
  }, [isOpen, mode, record]);

  useEffect(() => {
    if (!isOpen || !isCreate) return;

    let cancelled = false;
    setLoadingResidents(true);
    fetchAllActiveResidents(() => cancelled)
      .then((list) => {
        if (cancelled) return;
        setResidents(list);
        setForm((prev) => ({
          ...prev,
          residentId: prev.residentId || list[0]?.id || '',
        }));
      })
      .catch(() => {
        if (!cancelled) {
          setResidents([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingResidents(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isCreate]);

  if (!isOpen) return null;
  if ((isRenew || isStatus) && !record) return null;

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const startDate = isCreate ? form.startDate : toDateInput(record.startDate);

    if (isCreate) {
      if (!form.residentId) {
        setError('Vui lòng chọn nhân khẩu.');
        return;
      }
      if (!startDate) {
        setError('Vui lòng chọn ngày bắt đầu.');
        return;
      }
      if (form.endDate && form.endDate < startDate) {
        setError('Ngày kết thúc không được trước ngày bắt đầu.');
        return;
      }
      if (!form.address.trim() || form.address.trim().length > 255) {
        setError('Địa chỉ phải từ 1 đến 255 ký tự.');
        return;
      }
      if (!form.reason.trim() || form.reason.trim().length > 500) {
        setError('Lý do phải từ 1 đến 500 ký tự.');
        return;
      }

      setSubmitting(true);
      try {
        await residentService.createTemporaryResidence({
          residentId: form.residentId,
          type: form.type,
          startDate,
          endDate: form.endDate || null,
          address: form.address.trim(),
          reason: form.reason.trim(),
        });
        await onSuccess?.('create');
        onClose();
      } catch (err) {
        setError(extractApiError(err, 'Không thể đăng ký khai báo tạm trú / tạm vắng.'));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (isRenew) {
      if (!form.endDate) {
        setError('Vui lòng chọn ngày kết thúc mới để gia hạn.');
        return;
      }
      if (startDate && form.endDate < startDate) {
        setError('Ngày kết thúc không được trước ngày bắt đầu.');
        return;
      }
      if (!form.address.trim() || form.address.trim().length > 255) {
        setError('Địa chỉ phải từ 1 đến 255 ký tự.');
        return;
      }
      if (!form.reason.trim() || form.reason.trim().length > 500) {
        setError('Lý do phải từ 1 đến 500 ký tự.');
        return;
      }

      setSubmitting(true);
      try {
        await residentService.updateTemporaryResidence(record.id, {
          endDate: form.endDate,
          address: form.address.trim(),
          reason: form.reason.trim(),
        });
        await onSuccess?.('renew');
        onClose();
      } catch (err) {
        setError(extractApiError(err, 'Không thể gia hạn khai báo.'));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!['EXPIRED', 'CANCELLED'].includes(form.status)) {
      setError('Trạng thái kết thúc không hợp lệ.');
      return;
    }
    if (form.endDate && startDate && form.endDate < startDate) {
      setError('Ngày kết thúc không được trước ngày bắt đầu.');
      return;
    }

    setSubmitting(true);
    try {
      await residentService.updateTemporaryResidence(record.id, {
        status: form.status,
        ...(form.endDate ? { endDate: form.endDate } : {}),
      });
      await onSuccess?.('status');
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Không thể cập nhật trạng thái khai báo.'));
    } finally {
      setSubmitting(false);
    }
  };

  const title = isRenew
    ? 'Gia hạn tạm trú / tạm vắng'
    : isStatus
      ? 'Kết thúc / Hủy khai báo'
      : 'Đăng ký tạm trú / tạm vắng';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="temp-residence-modal-title"
        className="bg-white rounded-xl border border-slate-200 shadow-lg max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 id="temp-residence-modal-title" className="text-lg font-semibold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Đóng hộp thoại tạm trú tạm vắng"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg"
          >
            {error}
          </div>
        )}

        {(isRenew || isStatus) && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm space-y-1">
            <div className="font-medium text-slate-900">{record.resident?.fullName || '—'}</div>
            <div className="text-slate-600">
              Căn hộ: {record.resident?.apartmentCode || '—'}
              {record.resident?.householdCode ? ` (${record.resident.householdCode})` : ''}
            </div>
            <div className="text-slate-600">
              Ngày bắt đầu: {toDateInput(record.startDate) || '—'}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isCreate && (
            <>
              <div>
                <label
                  htmlFor="temp-resident-select"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Nhân khẩu
                </label>
                <select
                  id="temp-resident-select"
                  required
                  value={form.residentId}
                  disabled={loadingResidents}
                  onChange={(e) => updateField('residentId', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {loadingResidents ? (
                    <option value="">Đang tải danh sách nhân khẩu...</option>
                  ) : residents.length === 0 ? (
                    <option value="">Không có nhân khẩu đang hoạt động</option>
                  ) : (
                    residents.map((resItem) => (
                      <option key={resItem.id} value={resItem.id}>
                        {resItem.fullName}
                        {resItem.household?.apartmentCode
                          ? ` — Căn ${resItem.household.apartmentCode}`
                          : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="temp-type-select"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Loại khai báo
                </label>
                <select
                  id="temp-type-select"
                  value={form.type}
                  onChange={(e) => updateField('type', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {TYPE_OPTIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="temp-start-date"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Ngày bắt đầu
                  </label>
                  <input
                    id="temp-start-date"
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) => updateField('startDate', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="temp-end-date"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Ngày kết thúc (tùy chọn)
                  </label>
                  <input
                    id="temp-end-date"
                    type="date"
                    value={form.endDate}
                    onChange={(e) => updateField('endDate', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </>
          )}

          {isRenew && (
            <div>
              <label
                htmlFor="temp-renew-end-date"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Ngày kết thúc mới
              </label>
              <input
                id="temp-renew-end-date"
                type="date"
                required
                value={form.endDate}
                onChange={(e) => updateField('endDate', e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          {(isCreate || isRenew) && (
            <>
              <div>
                <label
                  htmlFor="temp-address"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Địa chỉ tạm trú / nơi đến
                </label>
                <input
                  id="temp-address"
                  type="text"
                  required
                  maxLength={255}
                  value={form.address}
                  onChange={(e) => updateField('address', e.target.value)}
                  placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="temp-reason"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Lý do
                </label>
                <textarea
                  id="temp-reason"
                  rows={3}
                  required
                  maxLength={500}
                  value={form.reason}
                  onChange={(e) => updateField('reason', e.target.value)}
                  placeholder="Lý do đăng ký tạm trú hoặc tạm vắng..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </>
          )}

          {isStatus && (
            <>
              <div>
                <label
                  htmlFor="temp-status-select"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Trạng thái mới
                </label>
                <select
                  id="temp-status-select"
                  value={form.status}
                  onChange={(e) => updateField('status', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {END_STATUS_OPTIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="temp-status-end-date"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Ngày kết thúc (tùy chọn)
                </label>
                <input
                  id="temp-status-end-date"
                  type="date"
                  value={form.endDate}
                  onChange={(e) => updateField('endDate', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-4 py-2 text-sm font-medium text-white rounded-lg disabled:opacity-50 cursor-pointer ${
                isStatus ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {submitting
                ? 'Đang xử lý...'
                : isRenew
                  ? 'Lưu gia hạn'
                  : isStatus
                    ? 'Xác nhận kết thúc'
                    : 'Đăng ký'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
