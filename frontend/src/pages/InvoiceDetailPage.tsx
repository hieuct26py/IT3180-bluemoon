import { Link, useParams } from 'react-router-dom';
import { Heading, dateVN, link, money, panel, useResource } from '../components/finance/FinanceUI';
import { financeService as api } from '../services/financeService';
import { InvoiceFeeNotice, invoiceLabels } from '../components/finance/InvoiceFeeNotice';

export function InvoiceDetailPage() {
  const { id = '' } = useParams();
  const { data: invoice, fallback } = useResource((signal) => api.invoice(id, signal), id);
  if (!invoice) return fallback;
  const due = Math.max(0, invoice.totalAmount - invoice.paidAmount);
  return (
    <section className="space-y-5">
      <Link to={'/billing-periods/' + invoice.billingPeriodId} className={link}>
        ← {invoice.billingPeriod.name || invoice.billingPeriod.code}
      </Link>
      <Heading
        title={'Hóa đơn ' + invoice.invoiceCode}
        subtitle={invoice.household.householdCode + ' · Hạn nộp ' + dateVN(invoice.dueDate)}
      >
        <div>
          <span className="text-sm font-semibold">{invoiceLabels[invoice.status]}</span>
          <InvoiceFeeNotice invoice={invoice} />
        </div>
      </Heading>
      <div className={panel + ' overflow-x-auto'}>
        <table className="w-full text-right text-sm tabular-nums">
          <caption className="pb-4 text-left text-base font-semibold">
            Đơn giá khi phát hành
          </caption>
          <thead>
            <tr className="text-slate-600">
              <th className="text-left">Khoản thu</th>
              <th>Số lượng</th>
              <th>Đơn giá</th>
              <th>Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item) => (
              <tr key={item.id} className="border-b border-slate-100">
                <td className="py-3 pr-3 text-left">{item.feeName}</td>
                <td>{Number(item.quantity).toLocaleString('vi-VN')}</td>
                <td className="whitespace-nowrap px-3">
                  {/* An imported bill can store its entire amount in the unitPrice field. */}
                  {item.feeType?.category === 'UTILITY' &&
                  Number(item.quantity) !== 1 &&
                  item.unitPrice === item.amount
                    ? 'Theo bảng kê'
                    : money(item.unitPrice)}
                </td>
                <td className="whitespace-nowrap">{money(item.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-6 grid max-w-sm grid-cols-2 gap-2 text-sm tabular-nums">
          <dt>Phải thu</dt>
          <dd className="text-right">{money(invoice.totalAmount)}</dd>
          <dt>Đã nộp</dt>
          <dd className="text-right">{money(invoice.paidAmount)}</dd>
          <dt className="font-bold">Còn nợ</dt>
          <dd className="text-right font-bold text-blue-800">{money(due)}</dd>
        </dl>
      </div>
    </section>
  );
}
