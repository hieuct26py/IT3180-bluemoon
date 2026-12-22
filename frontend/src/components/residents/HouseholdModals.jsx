import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { fetchAllApartments, residentService } from '../../services/residentService';
import { getTodayInVietnam } from '../../utils/date';

export function ChangeHeadModal({ isOpen, household, onClose, onSuccess }) {
  const activeMembers = (household?.residents || []).filter((r) => r.isActive !== false);
  const candidates = activeMembers.filter((r) => r.id !== household?.headResidentId);

  const [newHeadId, setNewHeadId] = useState('');
  const [formerHeadRelation, setFormerHeadRelation] = useState('Thành viên');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNewHeadId(candidates[0]?.id || '');
      setFormerHeadRelation('Thành viên');
      setError('');
    }
  }, [isOpen, household?.id]);

  if (!isOpen || !household) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!newHeadId) {
      setError('Vui lòng chọn chủ hộ mới.');
      return;
    }

    const cleanedFormerRelation = formerHeadRelation.trim() || 'Thành viên';
    if (cleanedFormerRelation === 'Chủ hộ') {
      setError('Quan hệ mới của chủ hộ cũ không thể là "Chủ hộ".');
      return;
    }

    const relationships = activeMembers
      .filter((member) => member.id !== newHeadId)
      .map((member) => ({
        residentId: member.id,
        relationshipToHead:
          member.id === household.headResidentId
            ? cleanedFormerRelation
            : member.relationshipToHead && member.relationshipToHead !== 'Chủ hộ'
              ? member.relationshipToHead
              : 'Thành viên',
      }));

    setSubmitting(true);
    try {
      await residentService.changeHouseholdHead(household.id, {
        newHeadResidentId: newHeadId,
        relationships,
      });
      await onSuccess?.();
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Không thể đổi chủ hộ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-lg max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Đổi chủ hộ</h2>
          <button
            type="button"
            aria-label="Đóng hộp thoại đổi chủ hộ"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg">
            {error}
          </div>
        )}

        {candidates.length === 0 ? (
          <p className="text-sm text-slate-600">
            Hộ khẩu hiện chưa có thành viên khác đang hoạt động để chuyển quyền chủ hộ.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="change-head-select"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Chọn chủ hộ mới
              </label>
              <select
                id="change-head-select"
                value={newHeadId}
                onChange={(e) => setNewHeadId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {candidates.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.fullName} ({member.relationshipToHead || 'Thành viên'})
                  </option>
                ))}
              </select>
            </div>

            {household.headResidentId && (
              <div>
                <label
                  htmlFor="former-head-relation"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Quan hệ mới của chủ hộ cũ ({household.headResident?.fullName})
                </label>
                <input
                  id="former-head-relation"
                  type="text"
                  value={formerHeadRelation}
                  onChange={(e) => setFormerHeadRelation(e.target.value)}
                  placeholder="VD: Bố, Mẹ, Vợ, Thành viên..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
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
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang cập nhật...' : 'Xác nhận đổi chủ hộ'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function SplitHouseholdModal({ isOpen, household, onClose, onSuccess }) {
  const activeMembers = (household?.residents || []).filter((r) => r.isActive !== false);
  const splittableMembers = activeMembers.filter((r) => r.id !== household?.headResidentId);

  const [apartments, setApartments] = useState([]);
  const [householdCode, setHouseholdCode] = useState('');
  const [apartmentId, setApartmentId] = useState('');
  const [splitDate, setSplitDate] = useState(() => getTodayInVietnam());
  const [selectedIds, setSelectedIds] = useState([]);
  const [newHeadId, setNewHeadId] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setHouseholdCode('');
    setApartmentId('');
    setSplitDate(getTodayInVietnam());
    setSelectedIds([]);
    setNewHeadId('');
    setError('');

    let cancelled = false;
    fetchAllApartments({}, { isCancelled: () => cancelled })
      .then((items) => {
        if (!cancelled) {
          setApartments(items);
        }
      })
      .catch(() => {
        if (!cancelled) setApartments([]);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, household?.id]);

  if (!isOpen || !household) return null;

  const toggleMember = (memberId) => {
    setSelectedIds((prev) => {
      const next = prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId];
      if (!next.includes(newHeadId)) {
        setNewHeadId(next[0] || '');
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const code = householdCode.trim().toUpperCase();
    if (!code) {
      setError('Vui lòng nhập mã hộ khẩu mới.');
      return;
    }
    if (!apartmentId) {
      setError('Vui lòng chọn căn hộ đích.');
      return;
    }
    if (selectedIds.length === 0) {
      setError('Vui lòng chọn ít nhất một thành viên để tách hộ.');
      return;
    }
    if (!newHeadId || !selectedIds.includes(newHeadId)) {
      setError('Vui lòng chọn chủ hộ mới trong danh sách thành viên được tách.');
      return;
    }

    const relationships = selectedIds
      .filter((id) => id !== newHeadId)
      .map((residentId) => ({
        residentId,
        relationshipToHead: 'Thành viên',
      }));

    setSubmitting(true);
    try {
      const res = await residentService.splitHousehold(household.id, {
        householdCode: code,
        apartmentId,
        residentIds: selectedIds,
        newHeadResidentId: newHeadId,
        splitDate,
        relationships,
      });
      await onSuccess?.(res.data?.newHousehold);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Không thể tách hộ khẩu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-lg max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Tách hộ khẩu</h2>
          <button
            type="button"
            aria-label="Đóng hộp thoại tách hộ"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg">
            {error}
          </div>
        )}

        {splittableMembers.length === 0 ? (
          <p className="text-sm text-slate-600">
            Cần có ít nhất 1 thành viên khác ngoài chủ hộ hiện tại để thực hiện tách hộ.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="split-code"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Mã hộ khẩu mới
                </label>
                <input
                  id="split-code"
                  type="text"
                  required
                  placeholder="VD: HK-602"
                  value={householdCode}
                  onChange={(e) => setHouseholdCode(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="split-date"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Ngày tách hộ
                </label>
                <input
                  id="split-date"
                  type="date"
                  required
                  value={splitDate}
                  onChange={(e) => setSplitDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="split-apartment"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Căn hộ đích
              </label>
              <select
                id="split-apartment"
                required
                value={apartmentId}
                onChange={(e) => setApartmentId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Chọn căn hộ đích...</option>
                {apartments.map((apt) => (
                  <option key={apt.id} value={apt.id}>
                    {apt.code} — Tầng {apt.floor}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700">
                Chọn thành viên chuyển sang hộ mới
              </p>
              <p className="text-xs text-slate-500">
                Chủ hộ hiện tại không thể tách trực tiếp khi chưa đổi chủ hộ.
              </p>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-40 overflow-y-auto">
                {splittableMembers.map((member) => (
                  <label
                    key={member.id}
                    className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(member.id)}
                      onChange={() => toggleMember(member.id)}
                      className="rounded border-slate-300"
                    />
                    <span>
                      {member.fullName} ({member.relationshipToHead || 'Thành viên'})
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {selectedIds.length > 0 && (
              <div>
                <label
                  htmlFor="split-new-head"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Chủ hộ mới cho hộ tách ra
                </label>
                <select
                  id="split-new-head"
                  value={newHeadId}
                  onChange={(e) => setNewHeadId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {splittableMembers
                    .filter((m) => selectedIds.includes(m.id))
                    .map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.fullName}
                      </option>
                    ))}
                </select>
              </div>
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
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang tách hộ...' : 'Xác nhận tách hộ'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
