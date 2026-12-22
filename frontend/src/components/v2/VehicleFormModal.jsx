import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { fetchAllHouseholds } from '../../services/residentService';
import { v2Service } from '../../services/v2Service';
import { getTodayInVietnam } from '../../utils/date';

const VEHICLE_TYPE_NAMES = {
  MOTORBIKE: 'Xe máy',
  CAR: 'Ô tô',
};

function getVehicleTypeLabel(type, parkingRates) {
  const baseLabel = VEHICLE_TYPE_NAMES[type] || type;
  const rawRate = parkingRates?.[type];
  if (rawRate !== null && rawRate !== undefined) {
    const rate = Number(rawRate);
    if (Number.isFinite(rate) && rate >= 0) {
      return `${baseLabel} (${rate.toLocaleString('vi-VN')} đ/tháng)`;
    }
  }
  return baseLabel;
}

function normalizeLicensePlate(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

function toDateInput(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : getTodayInVietnam(date);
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

function buildInitialForm(mode, vehicle) {
  if ((mode === 'edit' || mode === 'unregister') && vehicle) {
    return {
      householdId: vehicle.household?.id || vehicle.householdId || '',
      licensePlate: vehicle.licensePlate || '',
      vehicleType: vehicle.vehicleType || 'MOTORBIKE',
      registeredAt: toDateInput(vehicle.registeredAt) || getTodayInVietnam(),
    };
  }

  return {
    householdId: '',
    licensePlate: '',
    vehicleType: 'MOTORBIKE',
    registeredAt: getTodayInVietnam(),
  };
}

function formatHouseholdLabel(household) {
  if (!household) return '—';
  const apartmentCode = household.apartment?.code || household.apartmentCode;
  const headName = household.headResident?.fullName;
  const parts = [household.householdCode || household.id];
  if (apartmentCode) parts[0] = `${parts[0]} (${apartmentCode})`;
  if (headName) parts.push(headName);
  return parts.join(' - ');
}

export function VehicleFormModal({
  isOpen,
  mode = 'create',
  vehicle = null,
  parkingRates = null,
  onClose,
  onSuccess,
}) {
  const [form, setForm] = useState(() => buildInitialForm(mode, vehicle));
  const [households, setHouseholds] = useState([]);
  const [loadingHouseholds, setLoadingHouseholds] = useState(false);
  const [householdsError, setHouseholdsError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const sessionIdRef = useRef(0);

  const isEdit = mode === 'edit';
  const isUnregister = mode === 'unregister';
  const isCreate = !isEdit && !isUnregister;

  useEffect(() => {
    sessionIdRef.current += 1;
    if (!isOpen) return;
    setForm(buildInitialForm(mode, vehicle));
    setError('');
    setHouseholdsError('');
    setSubmitting(false);
    return () => {
      sessionIdRef.current += 1;
    };
  }, [isOpen, mode, vehicle]);

  useEffect(() => {
    if (!isOpen || !isCreate) return;

    let cancelled = false;
    setLoadingHouseholds(true);
    setHouseholdsError('');
    fetchAllHouseholds({ status: 'ACTIVE' }, { isCancelled: () => cancelled })
      .then((list) => {
        if (cancelled) return;
        setHouseholds(list);
        setForm((prev) => ({
          ...prev,
          householdId: prev.householdId || list[0]?.id || '',
        }));
      })
      .catch((err) => {
        if (!cancelled) {
          setHouseholds([]);
          setHouseholdsError(
            extractApiError(err, 'Không thể tải danh sách hộ khẩu đang cư trú.')
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHouseholds(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isCreate]);

  if (!isOpen) return null;
  if ((isEdit || isUnregister) && !vehicle) return null;

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const validateVehicleFields = () => {
    if (isCreate && !form.householdId) {
      return 'Vui lòng chọn hộ khẩu.';
    }

    const plate = normalizeLicensePlate(form.licensePlate);
    if (!plate) {
      return 'Vui lòng nhập biển số xe.';
    }
    if (plate.length < 4 || plate.length > 20) {
      return 'Biển số xe phải từ 4 đến 20 ký tự.';
    }
    if (!/^[A-Z0-9.-]+$/.test(plate)) {
      return 'Biển số xe chỉ gồm chữ cái, chữ số, dấu gạch ngang (-) và dấu chấm (.).';
    }

    if (form.vehicleType !== 'MOTORBIKE' && form.vehicleType !== 'CAR') {
      return 'Vui lòng chọn loại phương tiện hợp lệ.';
    }

    if (!form.registeredAt) {
      return 'Vui lòng chọn ngày đăng ký.';
    }

    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    if (isUnregister) {
      if (vehicle.isActive === false) {
        setError('Phương tiện này đã ngừng gửi xe trước đó.');
        return;
      }

      const sessionId = sessionIdRef.current;
      setSubmitting(true);
      try {
        await v2Service.unregisterVehicle(vehicle.id);
        if (sessionId !== sessionIdRef.current) return;
        await onSuccess?.('unregister');
        if (sessionId !== sessionIdRef.current) return;
        onClose();
      } catch (err) {
        if (sessionId !== sessionIdRef.current) return;
        setError(extractApiError(err, 'Không thể ngừng gửi phương tiện.'));
      } finally {
        if (sessionId === sessionIdRef.current) {
          setSubmitting(false);
        }
      }
      return;
    }

    const validationError = validateVehicleFields();
    if (validationError) {
      setError(validationError);
      return;
    }

    const normalizedPlate = normalizeLicensePlate(form.licensePlate);
    const sessionId = sessionIdRef.current;

    setSubmitting(true);
    try {
      if (isEdit) {
        await v2Service.updateVehicle(vehicle.id, {
          licensePlate: normalizedPlate,
          vehicleType: form.vehicleType,
          registeredAt: form.registeredAt,
        });
        if (sessionId !== sessionIdRef.current) return;
        await onSuccess?.('edit');
      } else {
        await v2Service.createVehicle({
          householdId: form.householdId,
          licensePlate: normalizedPlate,
          vehicleType: form.vehicleType,
          registeredAt: form.registeredAt,
        });
        if (sessionId !== sessionIdRef.current) return;
        await onSuccess?.('create');
      }
      if (sessionId !== sessionIdRef.current) return;
      onClose();
    } catch (err) {
      if (sessionId !== sessionIdRef.current) return;
      setError(
        extractApiError(
          err,
          isEdit ? 'Không thể cập nhật thông tin phương tiện.' : 'Không thể đăng ký phương tiện mới.'
        )
      );
    } finally {
      if (sessionId === sessionIdRef.current) {
        setSubmitting(false);
      }
    }
  };

  const title = isUnregister
    ? 'Xác nhận ngừng gửi xe'
    : isEdit
      ? 'Cập nhật thông tin phương tiện'
      : 'Đăng ký phương tiện gửi xe';

  const alreadyUnregistered = isUnregister && vehicle.isActive === false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="vehicle-modal-title"
        className="bg-white rounded-xl border border-slate-200 shadow-lg max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="vehicle-modal-title" className="text-lg font-semibold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Đóng hộp thoại phương tiện"
            onClick={onClose}
            disabled={submitting}
            className="text-slate-400 hover:text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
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

        {isUnregister ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-sm space-y-1.5">
              <div className="font-semibold text-slate-900">Biển số: {vehicle.licensePlate}</div>
              <div className="text-slate-600">
                Loại xe: {getVehicleTypeLabel(vehicle.vehicleType, parkingRates)}
              </div>
              <div className="text-slate-600">
                Hộ khẩu: {formatHouseholdLabel(vehicle.household)}
              </div>
              <div className="text-slate-600">
                Ngày đăng ký: {toDateInput(vehicle.registeredAt) || '—'}
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm px-3 py-3 rounded-lg flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <p>
                Thao tác này thực hiện ngừng gửi mềm (soft-unregister): đánh dấu xe ngừng hoạt động
                từ hôm nay, không còn tính phí gửi xe các kỳ sau nhưng vẫn giữ nguyên lịch sử đối
                soát.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting || alreadyUnregistered}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang xử lý...' : 'Xác nhận ngừng gửi'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {isCreate ? (
              <div>
                <label
                  htmlFor="vehicle-household-select"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Hộ khẩu đăng ký
                </label>
                <select
                  id="vehicle-household-select"
                  value={form.householdId}
                  onChange={(e) => updateField('householdId', e.target.value)}
                  disabled={loadingHouseholds || submitting}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50"
                >
                  {loadingHouseholds ? (
                    <option value="">Đang tải danh sách hộ khẩu...</option>
                  ) : households.length === 0 ? (
                    <option value="">Không có hộ khẩu đang cư trú</option>
                  ) : (
                    households.map((hh) => (
                      <option key={hh.id} value={hh.id}>
                        {formatHouseholdLabel(hh)}
                      </option>
                    ))
                  )}
                </select>
                {householdsError && (
                  <p role="alert" className="text-xs text-red-600 mt-1">
                    {householdsError}
                  </p>
                )}
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700">
                <span className="font-medium text-slate-900">Hộ khẩu: </span>
                <span>{formatHouseholdLabel(vehicle.household)}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="vehicle-license-plate"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Biển số xe
              </label>
              <input
                id="vehicle-license-plate"
                type="text"
                value={form.licensePlate}
                onChange={(e) => updateField('licensePlate', e.target.value)}
                placeholder="VD: 29A-123.45"
                maxLength={24}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
              />
              <p className="text-xs text-slate-500 mt-1">
                Hệ thống tự động viết hoa và bỏ khoảng trắng thừa (4–20 ký tự, gồm chữ, số, dấu -
                hoặc .).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="vehicle-type-select"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Loại phương tiện
                </label>
                <select
                  id="vehicle-type-select"
                  value={form.vehicleType}
                  onChange={(e) => updateField('vehicleType', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {['MOTORBIKE', 'CAR'].map((type) => (
                    <option key={type} value={type}>
                      {getVehicleTypeLabel(type, parkingRates)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="vehicle-registered-at"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Ngày đăng ký
                </label>
                <input
                  id="vehicle-registered-at"
                  type="date"
                  value={form.registeredAt}
                  onChange={(e) => updateField('registeredAt', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting || (isCreate && loadingHouseholds)}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? 'Đang lưu...'
                  : isEdit
                    ? 'Lưu thay đổi'
                    : 'Đăng ký phương tiện'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
