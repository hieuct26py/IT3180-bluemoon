import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, X } from 'lucide-react';
import { residentService } from '../../services/residentService';

const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Nam' },
  { value: 'FEMALE', label: 'Nữ' },
  { value: 'OTHER', label: 'Khác' },
];

const CREATE_CHANGE_TYPES = [
  { value: 'MOVE_IN', label: 'Chuyển đến (MOVE_IN)' },
  { value: 'BIRTH', label: 'Mới sinh / Khai sinh (BIRTH)' },
];

const DELETE_CHANGE_TYPES = [
  { value: 'MOVE_OUT', label: 'Chuyển đi (MOVE_OUT)' },
  { value: 'DEATH', label: 'Qua đời / Khai tử (DEATH)' },
];

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function toDateInput(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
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

function buildInitialForm(mode, resident) {
  if (mode === 'edit' && resident) {
    return {
      householdId: resident.household?.id || resident.householdId || '',
      fullName: resident.fullName || '',
      cccd: resident.cccd || '',
      dateOfBirth: toDateInput(resident.dateOfBirth),
      gender: resident.gender || 'MALE',
      phone: resident.phone || '',
      relationshipToHead: resident.relationshipToHead || '',
      changeType: 'MOVE_IN',
      changeDate: todayString(),
      note: '',
    };
  }

  if (mode === 'delete') {
    return {
      householdId: resident?.household?.id || resident?.householdId || '',
      fullName: resident?.fullName || '',
      cccd: '',
      dateOfBirth: '',
      gender: 'MALE',
      phone: '',
      relationshipToHead: '',
      changeType: 'MOVE_OUT',
      changeDate: todayString(),
      note: '',
    };
  }

  return {
    householdId: '',
    fullName: '',
    cccd: '',
    dateOfBirth: '',
    gender: 'MALE',
    phone: '',
    relationshipToHead: '',
    changeType: 'MOVE_IN',
    changeDate: todayString(),
    note: '',
  };
}

export function ResidentFormModal({
  isOpen,
  mode = 'create',
  resident = null,
  onClose,
  onSuccess,
}) {
  const [form, setForm] = useState(() => buildInitialForm(mode, resident));
  const [households, setHouseholds] = useState([]);
  const [loadingHouseholds, setLoadingHouseholds] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isEdit = mode === 'edit';
  const isDelete = mode === 'delete';
  const isHead = Boolean(resident?.isHead || resident?.relationshipToHead === 'Chủ hộ');
  const residentHouseholdId = resident?.household?.id || resident?.householdId;

  useEffect(() => {
    if (!isOpen) return;
    setForm(buildInitialForm(mode, resident));
    setError('');
  }, [isOpen, mode, resident]);

  useEffect(() => {
    if (!isOpen || mode !== 'create') return;

    let cancelled = false;
    setLoadingHouseholds(true);
    residentService
      .getHouseholds({ status: 'ACTIVE', limit: 100 })
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setHouseholds(list);
        setForm((prev) => ({
          ...prev,
          householdId: prev.householdId || list[0]?.id || '',
        }));
      })
      .catch(() => {
        if (!cancelled) {
          setHouseholds([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHouseholds(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, mode]);

  if (!isOpen) return null;
  if ((isEdit || isDelete) && !resident) return null;

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const validatePersonFields = () => {
    const trimmedName = form.fullName.trim();
    if (!trimmedName || trimmedName.length > 120) {
      return 'Họ và tên phải từ 1 đến 120 ký tự.';
    }
    if (!form.dateOfBirth) {
      return 'Vui lòng chọn ngày sinh.';
    }
    const trimmedCccd = form.cccd.trim();
    if (trimmedCccd && !/^\d{9,12}$/.test(trimmedCccd)) {
      return 'CCCD phải gồm từ 9 đến 12 chữ số.';
    }
    const trimmedPhone = form.phone.trim();
    if (trimmedPhone && !/^0\d{9}$/.test(trimmedPhone)) {
      return 'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0.';
    }
    if (!isEdit || !isHead) {
      const trimmedRel = form.relationshipToHead.trim();
      if (!trimmedRel || trimmedRel.length > 50) {
        return 'Vui lòng nhập quan hệ với chủ hộ (tối đa 50 ký tự).';
      }
      if (trimmedRel === 'Chủ hộ') {
        return 'Quan hệ với chủ hộ không thể là "Chủ hộ".';
      }
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isDelete) {
      if (isHead) {
        setError('Cần đổi chủ hộ trước khi thực hiện thao tác này.');
        return;
      }
      if (!form.changeDate) {
        setError('Vui lòng chọn ngày biến động.');
        return;
      }
      if (form.note.trim().length > 500) {
        setError('Ghi chú tối đa 500 ký tự.');
        return;
      }

      setSubmitting(true);
      try {
        await residentService.deleteResident(resident.id, {
          changeType: form.changeType,
          changeDate: form.changeDate,
          note: form.note.trim() || undefined,
        });
        await onSuccess?.('delete');
        onClose();
      } catch (err) {
        setError(extractApiError(err, 'Không thể cập nhật trạng thái chuyển đi / khai tử.'));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!isEdit && !form.householdId) {
      setError('Vui lòng chọn hộ khẩu.');
      return;
    }

    const personError = validatePersonFields();
    if (personError) {
      setError(personError);
      return;
    }

    if (!isEdit && !form.changeDate) {
      setError('Vui lòng chọn ngày biến động.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEdit) {
        const payload = {
          fullName: form.fullName.trim(),
          cccd: form.cccd.trim() || null,
          dateOfBirth: form.dateOfBirth,
          gender: form.gender,
          phone: form.phone.trim() || null,
          ...(isHead ? {} : { relationshipToHead: form.relationshipToHead.trim() }),
        };
        await residentService.updateResident(resident.id, payload);
        await onSuccess?.('edit');
      } else {
        const payload = {
          householdId: form.householdId,
          fullName: form.fullName.trim(),
          cccd: form.cccd.trim() || null,
          dateOfBirth: form.dateOfBirth,
          gender: form.gender,
          phone: form.phone.trim() || null,
          relationshipToHead: form.relationshipToHead.trim(),
          changeType: form.changeType,
          changeDate: form.changeDate,
          note: form.note.trim() || null,
        };
        await residentService.createResident(payload);
        await onSuccess?.('create');
      }
      onClose();
    } catch (err) {
      setError(
        extractApiError(
          err,
          isEdit ? 'Không thể cập nhật thông tin nhân khẩu.' : 'Không thể thêm nhân khẩu mới.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const title = isDelete
    ? 'Ghi nhận chuyển đi / khai tử'
    : isEdit
      ? 'Cập nhật thông tin nhân khẩu'
      : 'Thêm nhân khẩu mới';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="resident-modal-title"
        className="bg-white rounded-xl border border-slate-200 shadow-lg max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 id="resident-modal-title" className="text-lg font-semibold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Đóng hộp thoại nhân khẩu"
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

        {isDelete ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm space-y-1">
              <div className="font-medium text-slate-900">{resident.fullName}</div>
              <div className="text-slate-600">
                Hộ khẩu: {resident.household?.householdCode || residentHouseholdId || '—'}
                {resident.household?.apartmentCode ? ` (${resident.household.apartmentCode})` : ''}
              </div>
              <div className="text-slate-600">
                Quan hệ với chủ hộ: {resident.relationshipToHead || '—'}
              </div>
            </div>

            {isHead && (
              <div
                role="alert"
                className="bg-amber-50 border border-amber-200 text-amber-800 text-sm px-3 py-3 rounded-lg flex items-start gap-2.5"
              >
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-medium">Không thể xóa trực tiếp chủ hộ</p>
                  <p>
                    Nhân khẩu này đang là chủ hộ. Cần đổi chủ hộ trước khi cho chuyển đi hoặc khai
                    tử.
                  </p>
                  {residentHouseholdId && (
                    <Link
                      to={`/households/${residentHouseholdId}`}
                      onClick={onClose}
                      className="inline-block font-semibold text-amber-900 underline hover:text-amber-700"
                    >
                      Đi tới Chi tiết hộ khẩu để đổi chủ hộ
                    </Link>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="delete-change-type"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Loại biến động
                </label>
                <select
                  id="delete-change-type"
                  value={form.changeType}
                  disabled={isHead}
                  onChange={(e) => updateField('changeType', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {DELETE_CHANGE_TYPES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="delete-change-date"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Ngày biến động
                </label>
                <input
                  id="delete-change-date"
                  type="date"
                  required
                  disabled={isHead}
                  value={form.changeDate}
                  onChange={(e) => updateField('changeDate', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="delete-note"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Ghi chú
              </label>
              <textarea
                id="delete-note"
                rows={3}
                maxLength={500}
                disabled={isHead}
                value={form.note}
                onChange={(e) => updateField('note', e.target.value)}
                placeholder="Lý do chuyển đi hoặc thông tin bổ sung..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isHead || submitting}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? 'Đang xử lý...' : 'Xác nhận'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isEdit && (
              <div>
                <label
                  htmlFor="resident-household"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Hộ khẩu
                </label>
                <select
                  id="resident-household"
                  required
                  value={form.householdId}
                  disabled={loadingHouseholds}
                  onChange={(e) => updateField('householdId', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {loadingHouseholds ? (
                    <option value="">Đang tải danh sách hộ khẩu...</option>
                  ) : households.length === 0 ? (
                    <option value="">Không có hộ khẩu đang hoạt động</option>
                  ) : (
                    households.map((hh) => (
                      <option key={hh.id} value={hh.id}>
                        {hh.householdCode}
                        {hh.apartment?.code ? ` (${hh.apartment.code})` : ''}
                        {hh.headResident?.fullName ? ` — ${hh.headResident.fullName}` : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="resident-full-name"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Họ và tên
              </label>
              <input
                id="resident-full-name"
                type="text"
                required
                maxLength={120}
                value={form.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                placeholder="Nguyễn Văn A"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="resident-dob"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Ngày sinh
                </label>
                <input
                  id="resident-dob"
                  type="date"
                  required
                  value={form.dateOfBirth}
                  onChange={(e) => updateField('dateOfBirth', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="resident-gender"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Giới tính
                </label>
                <select
                  id="resident-gender"
                  value={form.gender}
                  onChange={(e) => updateField('gender', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {GENDER_OPTIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="resident-cccd"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  CCCD (tùy chọn)
                </label>
                <input
                  id="resident-cccd"
                  type="text"
                  value={form.cccd}
                  onChange={(e) => updateField('cccd', e.target.value)}
                  placeholder="9–12 chữ số"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="resident-phone"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Số điện thoại (tùy chọn)
                </label>
                <input
                  id="resident-phone"
                  type="text"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="0xxxxxxxxx"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {isEdit && isHead ? (
              <div className="bg-blue-50 border border-blue-200 text-blue-800 text-xs px-3 py-2 rounded-lg">
                Nhân khẩu này đang là <strong>Chủ hộ</strong>. Trường quan hệ với chủ hộ được giữ
                cố định — sử dụng chức năng Đổi chủ hộ tại Chi tiết hộ khẩu nếu cần thay đổi.
              </div>
            ) : (
              <div>
                <label
                  htmlFor="resident-relationship"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Quan hệ với chủ hộ
                </label>
                <input
                  id="resident-relationship"
                  type="text"
                  required
                  maxLength={50}
                  value={form.relationshipToHead}
                  onChange={(e) => updateField('relationshipToHead', e.target.value)}
                  placeholder="VD: Vợ, Con, Bố, Mẹ, Thành viên..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            {!isEdit && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="create-change-type"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Loại biến động
                    </label>
                    <select
                      id="create-change-type"
                      value={form.changeType}
                      onChange={(e) => updateField('changeType', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {CREATE_CHANGE_TYPES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="create-change-date"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Ngày biến động
                    </label>
                    <input
                      id="create-change-date"
                      type="date"
                      required
                      value={form.changeDate}
                      onChange={(e) => updateField('changeDate', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="create-note"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Ghi chú (tùy chọn)
                  </label>
                  <input
                    id="create-note"
                    type="text"
                    maxLength={500}
                    value={form.note}
                    onChange={(e) => updateField('note', e.target.value)}
                    placeholder="Ghi chú biến động..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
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
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Thêm nhân khẩu'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
