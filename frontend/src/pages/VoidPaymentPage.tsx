import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DataTable } from '../components/ui/DataTable';
import { FormField } from '../components/ui/FormField';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  Heading,
  dateVN,
  link,
  money,
  panel,
  useFinanceList,
  useResource,
  messageOf,
} from '../components/finance/FinanceUI';
import { financeService as api, type Payment } from '../services/financeService';

export function VoidPaymentPage() {
  const { id } = useParams();
  return id ? <VoidForm key={id} id={id} /> : <VoidedPayments />;
}

function VoidedPayments() {
  const { table } = useFinanceList(api.payments, { status: 'VOIDED' });
  return (
    <main className="space-y-5">
      <Heading title="Phiếu đã hủy" subtitle="Hủy phiếu giữ nguyên lịch sử giao dịch.">
        <Link to="/payments/history" className={link}>
          Lịch sử thu tiền
        </Link>
      </Heading>
      <DataTable
        {...table}
        caption="Phiếu đã hủy"
        searchLabel="Tìm mã phiếu hoặc người nộp"
        columns={[
          {
            key: 'receiptCode',
            label: 'Phiếu thu',
            render: (r: Payment) => (
              <Link to={'/receipts/' + r.id} className={link}>
                {r.receiptCode}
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
          { key: 'voidedAt', label: 'Ngày hủy', render: (r: Payment) => dateVN(r.voidedAt, true) },
          { key: 'voidReason', label: 'Lý do' },
        ]}
      />
    </main>
  );
}

function UpdatedBalance({ id }: { id: string }) {
  const { data, fallback } = useResource((signal) => api.invoice(id, signal), id);
  if (!data) return fallback;
  return (
    <p>
      Hóa đơn{' '}
      <Link className={link} to={'/invoices/' + id}>
        {data.invoiceCode}
      </Link>{' '}
      còn nợ <strong>{money(Math.max(0, data.totalAmount - data.paidAmount))}</strong>
    </p>
  );
}

function VoidForm({ id }: { id: string }) {
  const { data: receipt, fallback, refresh } = useResource((signal) => api.receipt(id, signal), id);
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  if (!receipt) return fallback;
  const alreadyVoided = receipt.status === 'VOIDED';
  function check(e: FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 3 || reason.trim().length > 500)
      return setError('Lý do cần từ 3 đến 500 ký tự.');
    setError('');
    setConfirm(true);
  }
  async function submit() {
    if (done || alreadyVoided || receipt?.status !== 'COMPLETED') return;
    try {
      await api.voidPayment(id, reason.trim());
      setDone(true);
      refresh();
    } catch (e) {
      if (
        (e as { response?: { data?: { error?: { code?: string } } } }).response?.data?.error
          ?.code === 'PAYMENT_ALREADY_VOIDED'
      ) {
        setDone(true);
        refresh();
        return;
      }
      setError(messageOf(e));
      throw e;
    }
  }
  return (
    <main className="max-w-2xl space-y-5">
      <Link className={link} to="/payments/history">
        ← Lịch sử thu tiền
      </Link>
      <section className={panel + ' space-y-4'}>
        <Heading
          title={'Phiếu ' + receipt.receiptCode}
          subtitle={receipt.payerName + ' · ' + money(receipt.amount)}
        />
        {alreadyVoided || done ? (
          <>
            <p role="status">Phiếu đã hủy. {receipt.voidReason}</p>
            {receipt.invoice && <UpdatedBalance id={receipt.invoice.id} />}
            <Link className={link} to={'/receipts/' + id}>
              Xem biên lai
            </Link>
          </>
        ) : (
          <form className="space-y-4" onSubmit={check} noValidate>
            <FormField
              as="textarea"
              required
              label="Lý do hủy"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
              maxLength={500}
              error={!confirm ? error : ''}
            />
            <button
              className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white"
              disabled={receipt.status !== 'COMPLETED'}
            >
              Hủy phiếu
            </button>
          </form>
        )}
      </section>
      {confirm && (
        <ConfirmDialog
          isOpen
          danger
          title="Xác nhận hủy phiếu?"
          message={receipt.receiptCode + ' · ' + money(receipt.amount) + ' · ' + reason.trim()}
          onConfirm={submit}
          onClose={() => setConfirm(false)}
          errorMessage={error || undefined}
        />
      )}
    </main>
  );
}
