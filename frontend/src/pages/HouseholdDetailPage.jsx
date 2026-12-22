import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, GitBranch, Home, UserCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../config/navigation';
import { residentService } from '../services/residentService';
import { ChangeHeadModal, SplitHouseholdModal } from '../components/residents/HouseholdModals';

const HOUSEHOLD_STATUS_META = {
  ACTIVE: { label: 'Đang cư trú', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  MOVED_OUT: { label: 'Đã chuyển đi', className: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const RESIDENCY_STATUS_LABELS = {
  PERMANENT: 'Thường trú',
  TEMPORARY_RESIDENT: 'Tạm trú',
  TEMPORARY_ABSENT: 'Tạm vắng',
  MOVED_OUT: 'Đã chuyển đi',
};

const GENDER_LABELS = {
  MALE: 'Nam',
  FEMALE: 'Nữ',
  OTHER: 'Khác',
};

const PAYMENT_METHOD_LABELS = {
  CASH: 'Tiền mặt',
  BANK_TRANSFER: 'Chuyển khoản',
};

const PAYMENT_STATUS_META = {
  COMPLETED: { label: 'Đã thu', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  VOIDED: { label: 'Đã hủy', className: 'bg-red-50 text-red-700 border-red-200' },
};

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

function formatCurrency(value) {
  return `${Number(value || 0).toLocaleString('vi-VN')} đ`;
}

export function HouseholdDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const canManage = user?.role === ROLES.ADMIN || user?.role === ROLES.STAFF;

  const [household, setHousehold] = useState(null);
  const [payments, setPayments] = useState([]);
  const [paymentNote, setPaymentNote] = useState('');
  const [activeTab, setActiveTab] = useState('members');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [changeHeadOpen, setChangeHeadOpen] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitSuccessInfo, setSplitSuccessInfo] = useState(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const detailRes = await residentService.getHouseholdById(id);
      const loadedHousehold = detailRes.data?.household ?? detailRes.data;
      setHousehold(loadedHousehold || null);

      try {
        const paymentRes = await residentService.getHouseholdPaymentHistory(id);
        setPayments(Array.isArray(paymentRes.data) ? paymentRes.data : []);
        setPaymentNote('');
      } catch {
        setPayments([]);
        setPaymentNote('Chưa có dữ liệu lịch sử nộp phí hoặc phân hệ thu phí chưa kích hoạt.');
      }
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Không thể tải chi tiết hộ khẩu.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Đang tải thông tin chi tiết hộ khẩu...
      </div>
    );
  }

  if (error || !household) {
    return (
      <div className="space-y-4">
        <Link
          to="/households"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại danh sách hộ khẩu</span>
        </Link>
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
          {error || 'Không tìm thấy hộ khẩu yêu cầu.'}
        </div>
      </div>
    );
  }

  const statusMeta = HOUSEHOLD_STATUS_META[household.status] || {
    label: household.status,
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  const residents = Array.isArray(household.residents) ? household.residents : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/households"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Danh sách hộ khẩu</span>
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Home className="h-6 w-6 text-blue-600" />
              <span>Hộ khẩu {household.householdCode}</span>
            </h1>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusMeta.className}`}
            >
              {statusMeta.label}
            </span>
          </div>
        </div>

        {canManage && household.status === 'ACTIVE' && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setChangeHeadOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <UserCheck className="h-4 w-4 text-blue-600" />
              <span>Đổi chủ hộ</span>
            </button>
            <button
              type="button"
              onClick={() => setSplitOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer"
            >
              <GitBranch className="h-4 w-4" />
              <span>Tách hộ</span>
            </button>
          </div>
        )}
      </div>

      {splitSuccessInfo && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-3">
          <span>
            Đã tách thành công hộ mới <strong>{splitSuccessInfo.householdCode}</strong>.
          </span>
          <Link
            to={`/households/${splitSuccessInfo.id}`}
            className="font-semibold underline hover:text-emerald-950"
          >
            Xem hộ mới
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs font-medium text-slate-500 uppercase">Căn hộ</p>
          <p className="text-lg font-semibold text-slate-900 mt-1">
            {household.apartment?.code || '—'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Tầng {household.apartment?.floor ?? '—'} • {household.apartment?.areaSqm ?? '—'} m²
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs font-medium text-slate-500 uppercase">Chủ hộ</p>
          <p className="text-lg font-semibold text-slate-900 mt-1">
            {household.headResident?.fullName || 'Chưa gán chủ hộ'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {household.headResident?.phone || 'Chưa có SĐT'}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs font-medium text-slate-500 uppercase">Số thành viên</p>
          <p className="text-lg font-semibold text-slate-900 mt-1">
            {residents.filter((r) => r.isActive !== false).length} nhân khẩu
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Tổng hồ sơ: {residents.length}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs font-medium text-slate-500 uppercase">Thời gian cư trú</p>
          <p className="text-lg font-semibold text-slate-900 mt-1">
            {formatDate(household.moveInDate)}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Chuyển đi: {formatDate(household.moveOutDate)}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-4 flex gap-4 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('members')}
            className={`inline-flex items-center gap-2 py-3 text-sm font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'members'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Thành viên hộ khẩu ({residents.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`inline-flex items-center gap-2 py-3 text-sm font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'payments'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            <span>Lịch sử nộp phí ({payments.length})</span>
          </button>
        </div>

        {activeTab === 'members' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Họ và tên</th>
                  <th className="px-4 py-3 font-semibold">CCCD</th>
                  <th className="px-4 py-3 font-semibold">Ngày sinh</th>
                  <th className="px-4 py-3 font-semibold">Giới tính</th>
                  <th className="px-4 py-3 font-semibold">Quan hệ với chủ hộ</th>
                  <th className="px-4 py-3 font-semibold">Cư trú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {residents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Hộ khẩu chưa có thành viên nào.
                    </td>
                  </tr>
                ) : (
                  residents.map((member) => {
                    const isHead =
                      member.id === household.headResidentId || member.isHead === true;
                    return (
                      <tr key={member.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-900">
                          <div className="flex items-center gap-2">
                            <span>{member.fullName}</span>
                            {isHead && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
                                Chủ hộ
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{member.cccd || '—'}</td>
                        <td className="px-4 py-3 text-slate-600">{formatDate(member.dateOfBirth)}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {GENDER_LABELS[member.gender] || member.gender}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {member.relationshipToHead || '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {RESIDENCY_STATUS_LABELS[member.residencyStatus] ||
                            member.residencyStatus}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {paymentNote && payments.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500">{paymentNote}</div>
            ) : payments.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500">
                Chưa có giao dịch nộp phí nào cho hộ khẩu này.
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Mã biên lai</th>
                    <th className="px-4 py-3 font-semibold">Ngày thu</th>
                    <th className="px-4 py-3 font-semibold">Người nộp</th>
                    <th className="px-4 py-3 font-semibold">Hình thức</th>
                    <th className="px-4 py-3 font-semibold text-right">Số tiền</th>
                    <th className="px-4 py-3 font-semibold">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((payment) => {
                    const pMeta = PAYMENT_STATUS_META[payment.status] || {
                      label: payment.status,
                      className: 'bg-slate-100 text-slate-600 border-slate-200',
                    };
                    return (
                      <tr key={payment.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {payment.receiptCode}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {formatDate(payment.paymentDate)}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{payment.payerName || '—'}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {PAYMENT_METHOD_LABELS[payment.method] || payment.method}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {formatCurrency(payment.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${pMeta.className}`}
                          >
                            {pMeta.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
      <ChangeHeadModal
        isOpen={changeHeadOpen}
        household={household}
        onClose={() => setChangeHeadOpen(false)}
        onSuccess={loadDetail}
      />

      <SplitHouseholdModal
        isOpen={splitOpen}
        household={household}
        onClose={() => setSplitOpen(false)}
        onSuccess={async (newHousehold) => {
          if (newHousehold) setSplitSuccessInfo(newHousehold);
          await loadDetail();
        }}
      />
    </div>
  );
}
