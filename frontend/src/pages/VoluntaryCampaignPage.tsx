import { useState, type FormEvent } from 'react';
import { DataTable } from '../components/ui/DataTable';
import { FormField } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  Heading,
  link,
  money,
  primary,
  useAction,
  useFinanceList,
  useResource,
  messageOf,
} from '../components/finance/FinanceUI';
import { financeService as api, type Fee } from '../services/financeService';

export function VoluntaryCampaignPage() {
  const { table, refresh, filter } = useFinanceList(api.campaigns);
  const stats = useResource(api.campaignStats, 'voluntary');
  const { run, busy, error, setError, setNotice, toast } = useAction();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Fee | null>(null);
  const totals = new Map(stats.data?.map((t) => [t.feeTypeId, t]));
  async function toggle() {
    if (!selected) return;
    try {
      await api.updateFee(selected.id, { isActive: !selected.isActive });
      setNotice(
        selected.isActive
          ? 'Đã dừng nhận đóng góp cho ' + selected.name + '.'
          : 'Đã mở lại ' + selected.name + '.'
      );
      refresh();
      stats.refresh();
    } catch (e) {
      setError(messageOf(e));
      throw e;
    }
  }
  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const code = String(form.get('code')).trim().toUpperCase();
    const name = String(form.get('name')).trim();
    if (!name || !code) return setError('Hãy nhập mã và tên quỹ.');
    if (!/^[A-Z0-9_-]{2,50}$/.test(code))
      return setError('Mã quỹ cần từ 2 đến 50 ký tự, chỉ gồm chữ không dấu, số, gạch dưới và gạch ngang.');
    void run(async () => {
      await api.createCampaign({ code, name, description: String(form.get('description')).trim() });
      setOpen(false);
      refresh();
      stats.refresh();
    }, 'Đã tạo đợt đóng góp.');
  }
  return (
    <section className="space-y-5">
      <Heading
        title="Quỹ tự nguyện"
        subtitle="Số hộ và số tiền chỉ tính các phiếu thu đã hoàn thành."
      >
        <button
          className={primary}
          onClick={() => {
            setError('');
            setNotice('');
            setOpen(true);
          }}
        >
          Tạo đợt đóng góp
        </button>
      </Heading>
      <div className="flex flex-wrap gap-3 items-center">
        <FormField
          label="Tiếp nhận"
          as="select"
          onChange={(e) => filter('isActive', e.target.value)}
        >
          <option value="">Tất cả</option>
          <option value="true">Đang nhận</option>
          <option value="false">Đã dừng</option>
        </FormField>
        {stats.loading && <span role="status">Đang tải số liệu quỹ…</span>}
        {stats.error && (
          <div role="alert" className="text-sm text-amber-800">
            Chưa tải được số liệu quỹ.{' '}
            <button onClick={stats.refresh} className={link}>
              Thử lại
            </button>
          </div>
        )}
      </div>
      <DataTable
        {...table}
        caption="Đợt đóng góp"
        searchLabel="Tìm theo tên hoặc mã quỹ"
        columns={[
          { key: 'code', label: 'Mã quỹ' },
          { key: 'name', label: 'Tên đợt' },
          {
            key: 'total',
            label: 'Đã nhận',
            align: 'right',
            render: (r: Fee) => money(totals.get(r.id)?.totalAmount),
          },
          {
            key: 'count',
            label: 'Số hộ',
            align: 'right',
            render: (r: Fee) => totals.get(r.id)?.participatingHouseholds ?? '—',
          },
          {
            key: 'isActive',
            label: 'Trạng thái',
            render: (r: Fee) => (
              <StatusBadge tone={r.isActive ? 'success' : 'neutral'}>
                {r.isActive ? 'Đang nhận' : 'Đã dừng'}
              </StatusBadge>
            ),
          },
          {
            key: 'toggle',
            label: 'Thao tác',
            render: (r: Fee) => (
              <button
                className={link}
                aria-label={(r.isActive ? 'Dừng nhận' : 'Mở lại') + ' ' + r.name}
                onClick={() => {
                  setError('');
                  setNotice('');
                  setSelected(r);
                }}
              >
                {r.isActive ? 'Dừng nhận' : 'Mở lại'}
              </button>
            ),
          },
        ]}
      />
      {open && (
        <Modal isOpen title="Đợt đóng góp mới" busy={busy} onClose={() => setOpen(false)}>
          <form className="space-y-4" onSubmit={create}>
            <FormField
              name="code"
              label="Mã quỹ"
              required
              minLength={2}
              maxLength={50}
              pattern="[A-Za-z0-9_\-]+"
            />
            <FormField name="name" label="Tên đợt" required maxLength={150} />
            <FormField name="description" as="textarea" label="Mục đích" maxLength={1000} />
            {error && (
              <p role="alert" className="text-red-700">
                {error}
              </p>
            )}
            <button className={primary} disabled={busy}>
              Lưu đợt đóng góp
            </button>
          </form>
        </Modal>
      )}
      {selected && (
        <ConfirmDialog
          isOpen
          title={selected.isActive ? 'Dừng nhận đóng góp?' : 'Mở lại quỹ?'}
          message={selected.name}
          danger={selected.isActive}
          onClose={() => setSelected(null)}
          onConfirm={toggle}
          errorMessage={error || undefined}
        />
      )}
      {toast}
    </section>
  );
}
