import { Link, useSearchParams } from 'react-router-dom';
import { DataTable } from '../components/ui/DataTable';
import { FormField } from '../components/ui/FormField';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  Heading,
  dateVN,
  link,
  money,
  secondary,
  useFinanceList,
  useFinanceRole,
} from '../components/finance/FinanceUI';
import { financeService as api, type Payment, type Query } from '../services/financeService';

export function PaymentHistoryPage() {
  const [params] = useSearchParams();
  const householdId = params.get('householdId') || '';
  return <History key={householdId} householdId={householdId} />;
}

function History({ householdId }: { householdId: string }) {
  const { canCollect } = useFinanceRole();
  const load = householdId
    ? (query: Query, signal: AbortSignal) => api.history(householdId, query, signal)
    : api.payments;
  const { table, filter } = useFinanceList(load);
  return (
    <main className="space-y-5">
      <Heading
        title={householdId ? 'Lịch sử nộp tiền của hộ' : 'Lịch sử thu tiền'}
        subtitle="Phiếu mới nhất hiển thị trước. Chọn mã phiếu để xem và in lại."
      >
        {householdId && (
          <Link className={secondary} to="/payments/history">
            Xem mọi hộ
          </Link>
        )}
        {canCollect && (
          <Link className={secondary} to="/payments/voided">
            Phiếu đã hủy
          </Link>
        )}
      </Heading>
      <div className="flex flex-wrap gap-3">
        <FormField
          as="select"
          label="Trạng thái phiếu"
          onChange={(e) => filter('status', e.target.value)}
        >
          <option value="">Tất cả</option>
          <option value="COMPLETED">Đã thu</option>
          <option value="VOIDED">Đã hủy</option>
        </FormField>
        {!householdId && (
          <FormField
            as="select"
            label="Phương thức"
            onChange={(e) => filter('method', e.target.value)}
          >
            <option value="">Tất cả</option>
            <option value="CASH">Tiền mặt</option>
            <option value="BANK_TRANSFER">Chuyển khoản</option>
          </FormField>
        )}
      </div>
      <DataTable
        {...table}
        caption="Danh sách phiếu thu"
        searchLabel={householdId ? '' : 'Tìm mã phiếu, hộ, căn hộ hoặc người nộp'}
        columns={[
          {
            key: 'receiptCode',
            label: 'Phiếu thu',
            render: (r: Payment) => (
              <Link className={link} to={'/receipts/' + r.id}>
                {r.receiptCode}
              </Link>
            ),
          },
          {
            key: 'paymentDate',
            label: 'Ngày thu',
            render: (r: Payment) => dateVN(r.paymentDate, true),
          },
          {
            key: 'household',
            label: 'Hộ nộp',
            render: (r: Payment) =>
              r.household && (
                <Link className={link} to={'/payments/history?householdId=' + r.household.id}>
                  {r.household.householdCode}
                </Link>
              ),
          },
          { key: 'payerName', label: 'Người nộp' },
          {
            key: 'amount',
            label: 'Số tiền',
            align: 'right',
            render: (r: Payment) => money(r.amount),
          },
          {
            key: 'status',
            label: 'Trạng thái',
            render: (r: Payment) => (
              <StatusBadge tone={r.status === 'VOIDED' ? 'danger' : 'success'}>
                {r.status === 'VOIDED' ? 'Đã hủy' : 'Đã thu'}
              </StatusBadge>
            ),
          },
          ...(canCollect
            ? [
                {
                  key: 'cancel',
                  label: 'Thao tác',
                  render: (r: Payment) =>
                    r.status === 'COMPLETED' ? (
                      <Link className={link} to={'/payments/' + r.id + '/void'}>
                        Hủy phiếu
                      </Link>
                    ) : (
                      '—'
                    ),
                },
              ]
            : []),
        ]}
      />
    </main>
  );
}
