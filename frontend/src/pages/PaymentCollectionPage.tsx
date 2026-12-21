import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataTable } from '../components/ui/DataTable';
import { FormField } from '../components/ui/FormField';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  Heading,
  link,
  money,
  panel,
  primary,
  secondary,
  useFinanceList,
  messageOf,
} from '../components/finance/FinanceUI';
import {
  financeService as api,
  type Fee,
  type Invoice,
  type Household,
} from '../services/financeService';
import { InvoiceFeeNotice } from '../components/finance/InvoiceFeeNotice';
import { usePaymentSubmission } from '../hooks/usePaymentSubmission';

type Target = { invoice: Invoice; campaign?: never } | { campaign: Fee; invoice?: never };

function SelectInvoice({
  household,
  choose,
}: {
  household: Household;
  choose: (target: Target) => void;
}) {
  const { table } = useFinanceList(api.invoices, { householdId: household.id });
  return (
    <DataTable
      {...table}
      caption="Hóa đơn của hộ"
      searchLabel="Tìm mã hóa đơn"
      columns={[
        {
          key: 'invoiceCode',
          label: 'Hóa đơn',
          render: (r: Invoice) => (
            <>
              {r.invoiceCode}
              <InvoiceFeeNotice invoice={r} />
            </>
          ),
        },
        { key: 'period', label: 'Kỳ thu', render: (r: Invoice) => r.billingPeriod.name },
        {
          key: 'remaining',
          label: 'Còn nợ',
          align: 'right',
          render: (r: Invoice) => money(Math.max(0, r.totalAmount - r.paidAmount)),
        },
        {
          key: 'action',
          label: 'Thao tác',
          render: (r: Invoice) =>
            r.paidAmount >= r.totalAmount || r.status === 'PAID' ? (
              'Đã nộp đủ'
            ) : (
              <button className={link} onClick={() => choose({ invoice: r })}>
                Thu hóa đơn {r.invoiceCode}
              </button>
            ),
        },
      ]}
    />
  );
}

function SelectCampaign({ choose }: { choose: (target: Target) => void }) {
  const { table } = useFinanceList(api.campaigns, { isActive: true });
  return (
    <DataTable
      {...table}
      caption="Quỹ đang nhận đóng góp"
      searchLabel="Tìm quỹ"
      columns={[
        { key: 'code', label: 'Mã quỹ' },
        { key: 'name', label: 'Tên quỹ' },
        {
          key: 'action',
          label: 'Thao tác',
          render: (r: Fee) =>
            r.isActive && (
              <button className={link} onClick={() => choose({ campaign: r })}>
                Góp quỹ {r.code}
              </button>
            ),
        },
      ]}
    />
  );
}

function CollectionForm({
  household,
  target,
  reset,
}: {
  household: Household;
  target: Target;
  reset: () => void;
}) {
  const { invoice, campaign } = target;
  const max = invoice ? invoice.totalAmount - invoice.paidAmount : undefined;
  const title = invoice?.invoiceCode ?? campaign?.name;
  const { submitPayment, status } = usePaymentSubmission();
  const navigate = useNavigate();
  const [payer, setPayer] = useState(household.headResident?.fullName || '');
  const [amount, setAmount] = useState(max ? String(max) : '');
  const [method, setMethod] = useState('CASH');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const locked = status !== 'idle';
  useEffect(() => {
    if (!uncertain && status !== 'submitting') return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [uncertain, status]);
  function validate(e: FormEvent) {
    e.preventDefault();
    if (locked) return;
    if (!payer.trim()) return setError('Nhập tên người nộp.');
    if (!Number.isSafeInteger(Number(amount)) || Number(amount) < 1)
      return setError('Số tiền phải là số nguyên dương.');
    if (max != null && Number(amount) > max) return setError('Số tiền vượt quá công nợ còn lại.');
    setError('');
    setConfirm(true);
  }
  async function submit() {
    setError('');
    try {
      const { data } = await submitPayment({
        householdId: household.id,
        ...(invoice ? { invoiceId: invoice.id } : { feeTypeId: campaign!.id }),
        payerName: payer.trim(),
        amount: Number(amount),
        method,
      });
      if (!data?.payment?.id) throw new Error('Chưa nhận được mã phiếu.');
      navigate('/receipts/' + data.payment.id, {
        replace: true,
        state: { fromCollection: true },
      });
    } catch (e) {
      const code = (e as { response?: { status?: number } }).response?.status;
      const declined = code !== undefined && [400, 403, 404, 409, 422].includes(code);
      setRejected(declined);
      setUncertain(!declined);
      setError(messageOf(e));
    }
  }
  return (
    <section className={panel + ' max-w-2xl space-y-4'}>
      <h2 className="text-lg font-semibold">
        {household.householdCode} · {title}
      </h2>
      {invoice && <InvoiceFeeNotice invoice={invoice} />}
      {max != null && (
        <p>
          Còn nợ <strong>{money(max)}</strong>
        </p>
      )}
      <form className="space-y-4" onSubmit={validate} noValidate>
        <fieldset disabled={locked || confirm} onChange={() => setError('')} className="space-y-4">
          <FormField
            label="Người nộp"
            value={payer}
            maxLength={120}
            onChange={(e) => setPayer(e.target.value)}
            required
          />
          <FormField
            label="Số tiền (đ)"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            max={max}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <FormField
            label="Phương thức"
            as="select"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            <option value="CASH">Tiền mặt</option>
            <option value="BANK_TRANSFER">Chuyển khoản</option>
          </FormField>
        </fieldset>
        {error && (
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        {uncertain && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            {status === 'success'
              ? 'Máy chủ đã phản hồi nhưng thiếu mã phiếu. Hãy đối chiếu lịch sử thu trước khi lập phiếu mới.'
              : 'Chưa xác định đã ghi phiếu hay chưa. Hãy gửi lại đúng giao dịch này hoặc đối chiếu lịch sử trước khi lập phiếu mới.'}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {(!locked || rejected) && (
            <button type="button" className={secondary} onClick={reset}>
              Chọn lại
            </button>
          )}
          {!locked && (
            <button className={primary} type="submit">
              Kiểm tra phiếu
            </button>
          )}
          {uncertain && status === 'error' && (
            <button type="button" className={primary} onClick={submit}>
              Gửi lại cùng khóa
            </button>
          )}
          {status === 'submitting' && <p role="status">Đang ghi phiếu…</p>}
        </div>
      </form>
      {confirm && (
        <ConfirmDialog
          isOpen
          title="Xác nhận đã nhận tiền?"
          message={
            household.householdCode +
            ' · ' +
            title +
            ' · ' +
            payer.trim() +
            ' · ' +
            money(Number(amount)) +
            ' · ' +
            (method === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản')
          }
          onConfirm={submit}
          onClose={() => setConfirm(false)}
        />
      )}
    </section>
  );
}

export function PaymentCollectionPage() {
  const [household, setHousehold] = useState<Household | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [voluntary, setVoluntary] = useState(false);
  const { table } = useFinanceList(api.households);
  return (
    <main className="space-y-5">
      <Heading
        title="Thu phí"
        subtitle="Chọn hộ, đối chiếu khoản thu và xác nhận số tiền thực nhận."
      />
      {!household ? (
        <DataTable
          {...table}
          caption="Chọn hộ nộp tiền"
          searchLabel="Tìm mã hộ, căn hộ hoặc chủ hộ"
          columns={[
            { key: 'householdCode', label: 'Mã hộ' },
            { key: 'apartment', label: 'Căn hộ', render: (r: Household) => r.apartment?.code },
            {
              key: 'head',
              label: 'Chủ hộ',
              render: (r: Household) => r.headResident?.fullName ?? '—',
            },
            {
              key: 'choose',
              label: 'Thao tác',
              render: (r: Household) => (
                <button className={link} onClick={() => setHousehold(r)}>
                  Chọn {r.householdCode}
                </button>
              ),
            },
          ]}
        />
      ) : target ? (
        <CollectionForm household={household} target={target} reset={() => setTarget(null)} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <strong>
              {household.householdCode} · {household.headResident?.fullName}
            </strong>
            <button className={link} onClick={() => setHousehold(null)}>
              Đổi hộ
            </button>
          </div>
          <div className="flex gap-2">
            <button
              aria-pressed={!voluntary}
              className={!voluntary ? primary : secondary}
              onClick={() => setVoluntary(false)}
            >
              Hóa đơn
            </button>
            <button
              aria-pressed={voluntary}
              className={voluntary ? primary : secondary}
              onClick={() => setVoluntary(true)}
            >
              Đóng góp quỹ
            </button>
          </div>
          {voluntary ? (
            <SelectCampaign choose={setTarget} />
          ) : (
            <SelectInvoice household={household} choose={setTarget} />
          )}
        </>
      )}
    </main>
  );
}
