import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { usePagedList } from '../hooks/usePagedList';
import { DataTable } from '../components/ui/DataTable';

const input = 'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-blue-600';

type Entry = {
  id: string;
  createdAt: string;
  action: string;
  actor: { id: string; username: string; fullName: string } | null;
  entityType: string;
  entityId: string | null;
  detail: unknown;
};

const descriptions: Record<string, string> = {
  ACCOUNT_CREATED: 'Tạo tài khoản',
  ACCOUNT_ROLE_UPDATED: 'Đổi vai trò',
  ACCOUNT_STATUS_CHANGED: 'Đổi trạng thái tài khoản',
  PASSWORD_CHANGED: 'Đổi mật khẩu',
  RESIDENCY_CHANGED: 'Biến động cư trú',
  HOUSEHOLD_SPLIT: 'Tách hộ',
  FEE_PRICE_UPDATED: 'Cập nhật đơn giá',
  BILLING_PERIOD_PUBLISHED: 'Phát hành kỳ thu',
  PAYMENT_RECORDED: 'Ghi nhận thu tiền',
  PAYMENT_VOIDED: 'Hủy phiếu thu',
};

const localTime = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Ho_Chi_Minh',
});

function actorName(row: Entry) {
  return row.actor ? row.actor.fullName + ' (' + row.actor.username + ')' : 'Hệ thống';
}

export function AuditLogPage() {
  const { apply, table } = usePagedList<Entry>('/audit-logs');
  const [selected, setSelected] = useState<Entry | null>(null);
  const [invalid, setInvalid] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (selected && element && !element.open) element.showModal();
  }, [selected]);

  function closeDetail() {
    dialog.current?.close();
    setSelected(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = (field: string) => String(fields.get(field)).trim();
    const from = text('from');
    const to = text('to');
    if (from && to && from > to) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    apply({
      actorId: text('actorId'), action: text('action'), entityType: text('entityType'),
      from: from && from + 'T00:00:00.000+07:00',
      to: to && to + 'T23:59:59.999+07:00',
    });
  }

  const columns = [
    { key: 'createdAt', label: 'Thời gian', render: (row: Entry) => localTime.format(new Date(row.createdAt)) },
    { key: 'actor', label: 'Người thực hiện', render: actorName },
    { key: 'action', label: 'Hành động', render: (row: Entry) => descriptions[row.action] ?? row.action },
    { key: 'entityType', label: 'Đối tượng' },
    { key: 'view', label: 'Chi tiết', render: (row: Entry) => (
      <button className="font-medium text-blue-700" onClick={() => setSelected(row)}>Xem</button>
    ) },
  ];

  return (
    <section className="space-y-5 text-slate-900">
      <div>
        <h1 className="text-2xl font-bold">Nhật ký kiểm toán</h1>
        <p className="mt-1 text-sm text-slate-600">Thời gian hiển thị và bộ lọc ngày sử dụng giờ Việt Nam.</p>
      </div>
      <form onSubmit={submit} onReset={() => { setInvalid(false); apply({}); }}
        className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2 xl:grid-cols-3">
        <label>Mã hành động
          <input className={input} name="action" list="log-actions" placeholder="Tất cả hành động" maxLength={80} />
        </label>
        <datalist id="log-actions">
          {Object.entries(descriptions).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </datalist>
        <label>Loại đối tượng
          <input className={input} name="entityType" maxLength={50} placeholder="User, Payment…" />
        </label>
        <label>Mã người thực hiện
          <input className={input} name="actorId" placeholder="UUID tài khoản"
            pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}" />
        </label>
        <label>Từ ngày<input className={input} type="date" name="from" onChange={() => setInvalid(false)} /></label>
        <label>Đến ngày<input className={input} type="date" name="to" onChange={() => setInvalid(false)} /></label>
        <div className="flex items-end gap-4 text-sm font-medium">
          <button className="rounded-lg bg-blue-700 px-4 py-2 text-white hover:bg-blue-800">Lọc nhật ký</button>
          <button type="reset" className="py-2 text-blue-700">Xóa lọc</button>
        </div>
        {invalid && <p className="col-span-full text-sm text-red-700" role="alert">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p>}
      </form>
      <div className="max-sm:[&_thead]:sr-only max-sm:[&_tbody_tr]:grid max-sm:[&_tbody_tr]:grid-cols-2
        max-sm:[&_tbody_tr]:py-3 max-sm:[&_td]:py-1 max-sm:[&_td:first-child]:col-span-2
        max-sm:[&_td]:break-words max-sm:[&_td]:min-w-0">
        <DataTable {...table} caption="Sự kiện hệ thống" columns={columns} searchLabel="" />
      </div>
      {selected && (
        <dialog ref={dialog} aria-labelledby="event-title" onCancel={closeDetail}
          className="m-auto max-h-[90dvh] w-[min(40rem,94vw)] overflow-auto rounded-xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/40">
          <div className="mb-5 flex items-center justify-between">
            <h2 id="event-title" className="text-lg font-semibold">Chi tiết sự kiện</h2>
            <button aria-label="Đóng hộp thoại" className="text-sm font-medium text-blue-700"
              onClick={closeDetail}>Đóng</button>
          </div>
          <dl className="space-y-2 break-words text-sm">
            {[
              ['Thời gian', localTime.format(new Date(selected.createdAt))],
              ['Người thực hiện', actorName(selected)], ['Mã người thực hiện', selected.actor?.id],
              ['Hành động', selected.action], ['Loại đối tượng', selected.entityType],
              ['Mã đối tượng', selected.entityId],
            ].map(([name, value]) => (
              <div key={name} className="grid gap-1 sm:grid-cols-[9rem_1fr]">
                <dt className="font-medium text-slate-600">{name}</dt>
                <dd className="min-w-0">{value ?? '—'}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-5 text-sm font-semibold">Dữ liệu chi tiết</h3>
          <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-slate-900 p-4 text-sm text-slate-100">
            {JSON.stringify(selected.detail, null, 2) ?? '—'}
          </pre>
        </dialog>
      )}
    </section>
  );
}
