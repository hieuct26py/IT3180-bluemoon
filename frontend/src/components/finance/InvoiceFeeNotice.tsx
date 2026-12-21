import type { Invoice } from '../../services/financeService';

export const invoiceLabels = { UNPAID: 'Chưa nộp', PARTIAL: 'Nộp một phần', PAID: 'Đã nộp đủ' };

export function InvoiceFeeNotice({ invoice }: { invoice: Invoice }) {
  // Older responses may omit categories. Only flag rows we can identify.
  const extrasOnly = invoice.items?.length && invoice.items.every(({ feeType }) =>
    feeType?.category === 'PARKING' || feeType?.category === 'UTILITY'
  );
  if (!extrasOnly) return null;
  return (
    <span className="mt-1 block text-xs font-semibold text-amber-800">
      Chưa có phí bắt buộc
    </span>
  );
}
