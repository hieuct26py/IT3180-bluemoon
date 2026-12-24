import { Link, useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom';
import { dateVN, money, panel, primary, secondary, useResource } from '../components/finance/FinanceUI';
import { financeService as api } from '../services/financeService';

export function ReceiptPrintPage() {
  const { id = '' } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const openedInApp = useNavigationType() === 'PUSH';
  const fromCollection = state?.fromCollection === true;
  const { data: receipt, fallback } = useResource((signal) => api.receipt(id, signal), id);
  if (!receipt) return fallback;
  const period = receipt.invoice?.billingPeriod;
  const rows = [
    ['Ngày thu', dateVN(receipt.paymentDate, true)],
    ['Người nộp', receipt.payerName],
    ['Mã hộ', receipt.household?.householdCode],
    ['Căn hộ', receipt.household?.apartment?.code],
    ['Chủ hộ', receipt.household?.headResident?.fullName],
    ...(receipt.invoice
      ? [
          ['Kỳ thu', period?.name?.trim() || period?.code],
          ['Hóa đơn', receipt.invoice.invoiceCode],
        ]
      : [['Quỹ tự nguyện', receipt.feeType?.name]]),
    ['Phương thức', receipt.method === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'],
    ['Người thu', receipt.collectedBy?.fullName],
  ];
  return (
    <section className="mx-auto max-w-2xl space-y-5" id="receipt">
      <style>
        {
          '@media print {body * { visibility:hidden } #receipt,#receipt * {visibility:visible} #receipt {position:absolute;inset:0 auto auto 0;width:100%;max-width:none} }'
        }
      </style>
      <article className={panel + ' space-y-5 text-slate-900 print:border-0'}>
        <header className="border-b pb-5 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-600">
            Ban quản trị chung cư BlueMoon
          </p>
          <h1 className="my-2 text-2xl font-bold">Biên lai thu tiền</h1>
          <p className="font-mono text-sm">{receipt.receiptCode}</p>
        </header>
        {receipt.status === 'VOIDED' && (
          <div className="rounded-lg border-2 border-red-700 p-3 text-red-800">
            <strong>ĐÃ HỦY</strong>
            <p>{receipt.voidReason}</p>
            <p>{dateVN(receipt.voidedAt, true)}</p>
          </div>
        )}
        <dl className="grid grid-cols-[minmax(6rem,1fr)_2fr] gap-3 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-slate-600">{label}</dt>
              <dd className="break-words text-right font-medium">{value || '—'}</dd>
            </div>
          ))}
        </dl>
        <div className="flex justify-between gap-4 border-t pt-4 text-lg font-bold">
          <span>Số tiền</span>
          <span>{money(receipt.amount)}</span>
        </div>
        <div className="flex justify-around pb-16 pt-4 text-sm">
          <span>Người nộp tiền</span>
          <span>Người thu tiền</span>
        </div>
      </article>
      <div className="flex flex-wrap gap-3 print:hidden">
        <button type="button" onClick={() => window.print()} className={primary}>
          In biên lai
        </button>
        {openedInApp ? (
          <button type="button" onClick={() => navigate(-1)} className={secondary}>
            Quay lại
          </button>
        ) : (
          <Link to={fromCollection ? '/payments/collect' : '/'} replace className={secondary}>
            {fromCollection ? 'Quay lại thu phí' : 'Về tổng quan'}
          </Link>
        )}
      </div>
    </section>
  );
}
