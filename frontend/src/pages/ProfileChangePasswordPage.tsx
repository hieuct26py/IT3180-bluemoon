import { useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { ContactRound, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FormField } from '../components/ui/FormField';
import { Toast } from '../components/ui/Toast';

const card = 'space-y-4 rounded-xl border border-slate-200 bg-white p-5';
const button = 'rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50';

function describeError(error: unknown) {
  const response = isAxiosError(error) ? error.response : undefined;
  if (response?.status === 429) return 'Vui lòng đợi ít phút trước khi thử lại.';
  if (response?.data?.error?.code === 'INVALID_CURRENT_PASSWORD') return 'Mật khẩu hiện tại không đúng.';
  if (response?.status === 409) return 'Địa chỉ email này đã được sử dụng.';
  return 'Chưa thể lưu thay đổi. Hãy kiểm tra thông tin và kết nối rồi thử lại.';
}

export function ProfileChangePasswordPage() {
  const { user, updateProfile, changePassword } = useAuth();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [contactError, setContactError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [mismatch, setMismatch] = useState(false);

  function checkConfirmation(event: FormEvent<HTMLFormElement>) {
    const fields = new FormData(event.currentTarget);
    const confirm = fields.get('confirm');
    setMismatch(Boolean(confirm) && confirm !== fields.get('newPassword'));
    setPasswordError('');
  }

  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setContactError('');
    setSaved(false);
    const fields = new FormData(event.currentTarget);
    const fullName = String(fields.get('fullName')).trim();
    const email = String(fields.get('email')).trim() || null;
    const phone = String(fields.get('phone')).trim() || null;
    if (!fullName) return setContactError('Vui lòng nhập họ tên.');
    if (phone && !/^0\d{9}$/.test(phone)) {
      return setContactError('Số điện thoại gồm 10 chữ số và bắt đầu bằng 0.');
    }
    setBusy(true);
    try {
      await updateProfile({ fullName, email, phone });
      setSaved(true);
    } catch (error) {
      setContactError(describeError(error));
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const current = String(fields.get('currentPassword'));
    const next = String(fields.get('newPassword'));
    if (next.length < 8 || next.length > 72) return setPasswordError('Mật khẩu mới cần từ 8 đến 72 ký tự.');
    if (current === next) return setPasswordError('Mật khẩu mới phải khác mật khẩu hiện tại.');
    if (fields.get('confirm') !== next) return setMismatch(true);
    setBusy(true);
    setPasswordError('');
    try {
      await changePassword(current, next);
    } catch (error) {
      setPasswordError(describeError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5 text-slate-900">
      <div>
        <h1 className="text-2xl font-bold">Hồ sơ cá nhân</h1>
        <p className="mt-1 text-sm text-slate-600">{user.username} · {user.role}</p>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <form className={card} onSubmit={saveContact} onChange={() => setSaved(false)}>
          <h2 className="flex items-center gap-2 font-semibold">
            <ContactRound aria-hidden="true" className="size-5 text-blue-700" /> Thông tin liên hệ
          </h2>
          <fieldset disabled={busy} className="space-y-4" key={JSON.stringify([user.fullName, user.email, user.phone])}>
            <FormField label="Họ và tên" name="fullName" defaultValue={user.fullName} maxLength={120} autoComplete="name" required />
            <FormField label="Email" name="email" type="email" defaultValue={user.email ?? ''} maxLength={255} autoComplete="email" />
            <FormField label="Số điện thoại" name="phone" type="tel" defaultValue={user.phone ?? ''} maxLength={10} autoComplete="tel" />
          </fieldset>
          {contactError && <p role="alert" className="text-sm text-red-700">{contactError}</p>}
          <Toast
            message={saved ? 'Đã cập nhật hồ sơ.' : ''}
            tone="success"
            onDismiss={() => setSaved(false)}
          />
          <button disabled={busy} className={button}>Lưu hồ sơ</button>
        </form>
        <form className={card} onSubmit={savePassword} onChange={checkConfirmation}>
          <h2 className="flex items-center gap-2 font-semibold">
            <KeyRound aria-hidden="true" className="size-5 text-blue-700" /> Đổi mật khẩu
          </h2>
          <fieldset disabled={busy} className="space-y-4">
            <input type="hidden" name="username" autoComplete="username" value={user.username} />
            <FormField label="Mật khẩu hiện tại" name="currentPassword" type="password" autoComplete="current-password" maxLength={72} required />
            <FormField label="Mật khẩu mới" name="newPassword" type="password" autoComplete="new-password" maxLength={72} hint="Từ 8 đến 72 ký tự, khác mật khẩu hiện tại." required />
            <FormField
              label="Xác nhận mật khẩu mới"
              name="confirm"
              type="password"
              autoComplete="new-password"
              maxLength={72}
              required
              error={mismatch ? 'Mật khẩu xác nhận không khớp.' : undefined}
            />
          </fieldset>
          <p className="text-sm text-slate-600">Sau khi đổi mật khẩu, bạn sẽ cần đăng nhập lại.</p>
          {passwordError && <p role="alert" className="text-sm text-red-700">{passwordError}</p>}
          <button disabled={busy} className={button}>Đổi mật khẩu</button>
        </form>
      </div>
    </section>
  );
}
