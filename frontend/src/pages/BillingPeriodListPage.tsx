import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormField } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';
import {
  Heading,
  dateVN,
  link,
  primary,
  useAction,
  useFinanceList,
  useFinanceRole,
} from '../components/finance/FinanceUI';
import { financeService as api, type Period } from '../services/financeService';
import { getTodayInVietnam } from '../utils/date';

export function BillingPeriodListPage() {
  const { canCollect } = useFinanceRole();
  const { table, filter, refresh } = useFinanceList(api.periods);
  const [open, setOpen] = useState(false);
  const { run, busy, error, setError, toast } = useAction();
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCollect) return;
    const form = new FormData(event.currentTarget);
    const [year, month] = String(form.get('month')).split('-').map(Number);
    const dueDate = String(form.get('dueDate'));
    void run(async () => {
      await api.createPeriod({ month, year, dueDate });
      setOpen(false);
      refresh();
    }, 'Đã tạo kỳ thu.');
  }
  return (
    <section className="space-y-5">
      <Heading
        title="Kỳ thu hàng tháng"
        subtitle="Chọn một kỳ để xem bảng kê hoặc phát hành hóa đơn."
      >
        {canCollect && (
          <button
            className={primary}
            onClick={() => {
              setOpen(true);
              setError('');
            }}
          >
            Tạo kỳ thu
          </button>
        )}
      </Heading>
      <div className="flex gap-3 flex-wrap">
        <FormField
          as="select"
          label="Trạng thái kỳ"
          onChange={(e) => filter('status', e.target.value)}
        >
          <option value="">Tất cả</option>
          <option value="OPEN">Đang mở</option>
          <option value="CLOSED">Đã chốt</option>
        </FormField>
        <FormField as="select" label="Năm" onChange={(e) => filter('year', e.target.value)}>
          <option value="">Mọi năm</option>
          {Array.from({ length: 81 }, (_, i) => 2020 + i).map((y) => (
            <option key={y}>{y}</option>
          ))}
        </FormField>
      </div>
      <DataTable
        {...table}
        caption="Danh sách kỳ thu"
        searchLabel="Tìm tên hoặc mã kỳ thu"
        columns={[
          {
            key: 'code',
            label: 'Kỳ thu',
            render: (r: Period) => (
              <Link className={link} to={'/billing-periods/' + r.id}>
                {r.name || r.code}
              </Link>
            ),
          },
          { key: 'id', label: 'Mã kỳ', render: (r: Period) => r.code },
          { key: 'dueDate', label: 'Hạn nộp', render: (r: Period) => dateVN(r.dueDate) },
          { key: 'invoices', label: 'Hóa đơn', render: (r: Period) => r._count?.invoices ?? '—' },
          {
            key: 'status',
            label: 'Trạng thái',
            render: (r: Period) => (
              <StatusBadge tone={r.status === 'OPEN' ? 'success' : 'neutral'}>
                {r.status === 'OPEN' ? 'Đang mở' : 'Đã chốt'}
              </StatusBadge>
            ),
          },
        ]}
      />
      {open && (
        <Modal isOpen title="Tạo kỳ thu mới" onClose={() => setOpen(false)} busy={busy}>
          <form className="space-y-4" onSubmit={create}>
            <FormField
              label="Tháng thu"
              name="month"
              type="month"
              required
              min="2020-01"
              max="2100-12"
              defaultValue={getTodayInVietnam().slice(0, 7)}
            />
            <FormField label="Hạn nộp" type="date" name="dueDate" required />
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <button className={primary} disabled={busy}>
              Lưu kỳ thu
            </button>
          </form>
        </Modal>
      )}
      {toast}
    </section>
  );
}
