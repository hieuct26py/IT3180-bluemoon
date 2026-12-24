import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DataTable } from '../components/ui/DataTable';
import { FormField } from '../components/ui/FormField';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Toast } from '../components/ui/Toast';
import {
  Heading,
  dateVN,
  link,
  money,
  primary,
  secondary,
  useFinanceList,
  useFinanceRole,
  useResource,
  messageOf,
} from '../components/finance/FinanceUI';
import { InvoiceFeeNotice, invoiceLabels } from '../components/finance/InvoiceFeeNotice';
import { financeService as api, type Invoice, type Period } from '../services/financeService';

export function BillingPeriodDetailPage() {
  const { id = '' } = useParams();
  return <PeriodView key={id} id={id} />;
}

function PeriodView({ id }: { id: string }) {
  const period = useResource((signal) => api.period(id, signal), id);
  const [notice, setNotice] = useState('');
  function onClosed() {
    setNotice('Đã chốt sổ kỳ thu.');
    period.refresh();
  }
  return (
    <>
      {period.data ? (
        <Ledger period={period.data} onClosed={onClosed} notify={setNotice} />
      ) : period.fallback}
      <Toast message={notice} tone="success" onDismiss={() => setNotice('')} />
    </>
  );
}

function Ledger({ period, onClosed, notify }: {
  period: Period;
  onClosed: () => void;
  notify: (message: string) => void;
}) {
  const { canCollect } = useFinanceRole();
  const { table, filter, refresh, total } = useFinanceList(api.invoices, {
    billingPeriodId: period.id,
  });
  const [confirm, setConfirm] = useState<'generate' | 'close' | null>(null);
  const [error, setError] = useState('');
  const open = period.status === 'OPEN';
  const generate = confirm === 'generate';
  async function apply() {
    if (!canCollect || !open || !confirm) return;
    try {
      if (generate) {
        const count = await api.generate(period.id, true);
        notify('Đã tạo hoặc cập nhật ' + count + ' hóa đơn.');
        refresh();
      } else {
        await api.closePeriod(period.id);
        onClosed();
      }
    } catch (e) {
      setError(messageOf(e));
      throw e;
    }
  }
  return (
    <section className="space-y-5">
      <Link to="/billing-periods" className={link}>
        ← Các kỳ thu
      </Link>
      <Heading
        title={period.name || period.code}
        subtitle={(open ? 'Đang mở' : 'Đã chốt') + ' · Hạn nộp ' + dateVN(period.dueDate)}
      >
        {canCollect && open && (
          <>
            <button
              className={secondary}
              onClick={() => {
                setConfirm('close');
                setError('');
              }}
            >
              Chốt sổ
            </button>
            <button
              className={primary}
              onClick={() => {
                setConfirm('generate');
                setError('');
              }}
            >
              Phát hành hóa đơn
            </button>
          </>
        )}
      </Heading>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <FormField
          label="Tình trạng nộp"
          as="select"
          onChange={(e) => filter('status', e.target.value)}
        >
          <option value="">Tất cả</option>
          {Object.entries(invoiceLabels).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </FormField>
        {typeof total === 'number' && (
          <p className="text-sm text-slate-600">{total} hóa đơn phù hợp</p>
        )}
      </div>
      <DataTable
        {...table}
        caption="Bảng kê hóa đơn"
        searchLabel="Mã hóa đơn, mã hộ hoặc căn hộ"
        columns={[
          {
            key: 'invoiceCode',
            label: 'Hóa đơn',
            render: (r: Invoice) => (
              <>
                <Link className={link} to={'/invoices/' + r.id}>
                  {r.invoiceCode}
                </Link>
                <InvoiceFeeNotice invoice={r} />
              </>
            ),
          },
          {
            key: 'household',
            label: 'Hộ nộp',
            render: ({ household }: Invoice) => (
              <>
                <span>{household.householdCode}</span>
                {household.apartment?.code && (
                  <small className="block text-slate-500">Căn hộ {household.apartment.code}</small>
                )}
              </>
            ),
          },
          {
            key: 'totalAmount',
            label: 'Phải thu',
            align: 'right',
            render: (r: Invoice) => money(r.totalAmount),
          },
          {
            key: 'paidAmount',
            label: 'Đã thu',
            align: 'right',
            render: (r: Invoice) => money(r.paidAmount),
          },
          {
            key: 'remaining',
            label: 'Còn nợ',
            align: 'right',
            render: (r: Invoice) => money(Math.max(0, r.totalAmount - r.paidAmount)),
          },
          { key: 'status', label: 'Trạng thái', render: (r: Invoice) => invoiceLabels[r.status] },
        ]}
      />
      {confirm && (
        <ConfirmDialog
          isOpen
          title={generate ? 'Phát hành hóa đơn?' : 'Chốt kỳ thu này?'}
          message={
            generate
              ? 'Với các hộ đang ở, hệ thống sẽ tạo hóa đơn nếu chưa có hoặc bổ sung phí bắt buộc còn thiếu vào hóa đơn trong kỳ. Số tiền đã thu được giữ nguyên.'
              : 'Hãy kiểm tra đủ các khoản bắt buộc trước khi chốt. Sau khi chốt, chỉ có thể thu nợ và hủy phiếu, không thể phát hành thêm hóa đơn.'
          }
          danger={!generate}
          onClose={() => setConfirm(null)}
          onConfirm={apply}
          errorMessage={error || undefined}
        />
      )}
    </section>
  );
}
