import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePagedList } from '../hooks/usePagedList';
import { apiClient } from '../services/apiClient';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';

const roles = { ADMIN: 'Quản trị viên', ACCOUNTANT: 'Kế toán', STAFF: 'Cán bộ' };
type Role = keyof typeof roles;
type Account = {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  status: 'ACTIVE' | 'DISABLED';
};
type Change = { user: Account; field: 'role' | 'status'; value: string; title: string };
const primary = 'inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50';
const control = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-blue-600';

function RoleOptions() {
  return Object.entries(roles).map(([key, label]) => <option key={key} value={key}>{label}</option>);
}

type AccountAction = 'create' | Change;

function AccountDialog({ action, close, saved }: {
  action: AccountAction;
  close: () => void;
  saved: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useLayoutEffect(() => {
    const element = dialog.current!;
    if (!element.open) element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    if (error && action !== 'create') cancel.current?.focus();
  }, [action, error]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const text = (key: string) => String(fields.get(key)).trim();
    if (action === 'create' && !text('fullName')) return setError('Hãy nhập họ tên.');
    setBusy(true);
    setError('');
    try {
      if (action === 'create') {
        await apiClient.post('/users', {
          username: text('username'), fullName: text('fullName'), password: fields.get('password'),
          role: text('role'), email: text('email') || null, phone: text('phone') || null,
        }, { timeout: 15000 });
        saved('Đã tạo tài khoản.');
      } else {
        const { user, field, value } = action;
        await apiClient.patch(`/users/${user.id}/${field}`, { [field]: value }, { timeout: 15000 });
        saved('Đã cập nhật tài khoản ' + user.username + '.');
      }
    } catch (err) {
      setError(action === 'create' && isAxiosError(err) && err.response?.status === 409
        ? 'Tên đăng nhập hoặc email đã được sử dụng.'
        : 'Chưa thể xác nhận kết quả. Kiểm tra thông tin và danh sách tài khoản trước khi thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="account-action" aria-busy={busy}
      onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}
      className="m-auto max-h-[90dvh] w-[min(36rem,94vw)] overflow-auto rounded-xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/40">
      <h2 id="account-action" className="mb-4 text-lg font-semibold">
        {action === 'create' ? 'Tạo tài khoản' : action.title}
      </h2>
      <form onSubmit={save} className="space-y-4">
        {action === 'create' ? (
          <fieldset className="grid gap-4 text-sm sm:grid-cols-2" disabled={busy}>
            <label>Họ và tên<input className={control} name="fullName" maxLength={120} required /></label>
            <label>Tên đăng nhập
              <input className={control} name="username" autoComplete="off" required
                pattern="[a-zA-Z0-9._\-]{3,50}" aria-describedby="username-hint" />
              <span id="username-hint" className="text-xs text-slate-500">3–50 ký tự chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.</span>
            </label>
            <label>Mật khẩu ban đầu
              <input className={control} name="password" type="password" autoComplete="new-password"
                minLength={8} maxLength={72} required aria-describedby="password-hint" />
              <span id="password-hint" className="text-xs text-slate-500">Từ 8 đến 72 ký tự.</span>
            </label>
            <label>Vai trò<select className={control} name="role" defaultValue="STAFF" required><RoleOptions /></select></label>
            <label>Email<input className={control} type="email" name="email" maxLength={255} /></label>
            <label>Số điện thoại
              <input className={control} type="tel" name="phone" pattern="0[0-9]{9}" aria-describedby="phone-hint" />
              <span id="phone-hint" className="text-xs text-slate-500">10 chữ số, bắt đầu bằng 0.</span>
            </label>
          </fieldset>
        ) : (
          <p>{action.title} cho {action.user.fullName} ({action.user.username})?
            {action.value === 'DISABLED' && ' Các phiên đăng nhập của tài khoản này sẽ bị thu hồi.'}
          </p>
        )}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-4 text-sm">
          <button ref={cancel} type="button" disabled={busy} onClick={close}>Hủy</button>
          <button disabled={busy} className={action !== 'create' && action.value === 'DISABLED'
            ? 'rounded-lg bg-red-700 px-4 py-2 font-medium text-white disabled:opacity-50' : primary}>
            {busy ? 'Đang lưu…' : action === 'create' ? 'Lưu tài khoản' : 'Xác nhận'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function UserManagementPage() {
  const { user: me } = useAuth();
  const { filters, apply, refresh, table } = usePagedList<Account>('/users');
  const [action, setAction] = useState<AccountAction | null>(null);
  const [notice, setNotice] = useState('');

  function begin(next: AccountAction) {
    if (next !== 'create' && next.user.id === me.id) return;
    setNotice('');
    setAction(next);
  }

  const columns = [
    { key: 'fullName', label: 'Tài khoản', render: (row: Account) => (
      <div><strong className="text-slate-900">{row.fullName}</strong><p className="text-slate-500">{row.username}</p></div>
    ) },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Vai trò', render: (row: Account) => row.id === me.id ? roles[row.role] : (
      <select
        className="rounded-lg border border-slate-300 px-2 py-1.5"
        aria-label={'Vai trò của ' + row.username}
        value={row.role}
        onChange={(event) => {
          const role = event.target.value as Role;
          begin({ user: row, field: 'role', value: role, title: 'Đổi vai trò thành ' + roles[role] });
        }}
      ><RoleOptions /></select>
    ) },
    { key: 'status', label: 'Trạng thái', render: (row: Account) => row.status === 'ACTIVE'
      ? <StatusBadge tone="success">Hoạt động</StatusBadge>
      : <StatusBadge tone="neutral">Đã khóa</StatusBadge> },
    { key: 'actions', label: 'Thao tác', render: (row: Account) => {
      if (row.id === me.id) return <span className="text-slate-500">Bạn</span>;
      const active = row.status === 'ACTIVE';
      const label = active ? 'Khóa' : 'Mở khóa';
      return (
        <button className={active ? 'font-medium text-red-700' : 'font-medium text-blue-700'}
          aria-label={label + ' ' + row.username}
          onClick={() => begin({
            user: row, field: 'status', value: active ? 'DISABLED' : 'ACTIVE', title: label + ' tài khoản',
          })}>{label}</button>
      );
    } },
  ];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Quản lý tài khoản</h1>
        <button className={primary} onClick={() => begin('create')}>
          <UserPlus aria-hidden="true" className="size-4" />Tạo tài khoản
        </button>
      </div>
      {notice && <div className="flex justify-between rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        <p role="status">{notice}</p>
        <button onClick={() => setNotice('')} className="font-medium underline">Đóng</button>
      </div>}
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <label>Vai trò
          <select className={control} value={filters.role ?? ''}
            onChange={(e) => apply({ ...filters, role: e.target.value })}>
            <option value="">Tất cả vai trò</option><RoleOptions />
          </select>
        </label>
        <label>Trạng thái
          <select className={control} value={filters.status ?? ''}
            onChange={(e) => apply({ ...filters, status: e.target.value })}>
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Hoạt động</option><option value="DISABLED">Đã khóa</option>
          </select>
        </label>
      </div>
      <div className="max-sm:[&_thead]:sr-only max-sm:[&_tbody_tr]:grid max-sm:[&_tbody_tr]:grid-cols-2
        max-sm:[&_tbody_tr]:py-3 max-sm:[&_td]:py-1 max-sm:[&_td:nth-child(-n+2)]:col-span-2
        max-sm:[&_td]:break-words max-sm:[&_td]:min-w-0">
        <DataTable {...table} columns={columns} caption="Tài khoản ban quản trị" searchLabel="Tìm tên, tài khoản hoặc email" />
      </div>
      {action && <AccountDialog action={action} close={() => setAction(null)} saved={(message) => {
        if (action === 'create') apply({});
        else refresh();
        setAction(null);
        setNotice(message);
      }} />}
    </section>
  );
}
