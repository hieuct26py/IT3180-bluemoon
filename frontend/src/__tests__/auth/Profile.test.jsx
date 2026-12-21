import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../../context/AuthContext';
import { ProtectedRoute } from '../../components/ProtectedRoute';
import { ProfileChangePasswordPage } from '../../pages/ProfileChangePasswordPage';
import { LoginPage } from '../../pages/LoginPage';
import { apiClient } from '../../services/apiClient';

const previous = apiClient.defaults.adapter;
const user = { id: 'staff-id', role: 'STAFF', username: 'staff', fullName: 'Hà An', phone: '0901000000' };
afterEach(() => { apiClient.defaults.adapter = previous; });

function CurrentUser() {
  return <h1>{useAuth().user.fullName}</h1>;
}

async function openProfile(reply) {
  const submitted = vi.fn(reply);
  apiClient.defaults.adapter = async (config) => {
    const data = config.url === '/auth/me' ? { user } : submitted(config.url, JSON.parse(config.data));
    return { config, status: 200, data: { data } };
  };
  render(
    <MemoryRouter initialEntries={['/profile']}>
      <AuthProvider>
        <Routes>
          <Route path="/profile" element={<ProtectedRoute><CurrentUser /><ProfileChangePasswordPage /></ProtectedRoute>} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<CurrentUser />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
  await screen.findByRole('heading', { name: 'Hồ sơ cá nhân' });
  return submitted;
}

const input = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));

function submitPassword(password, confirm = password) {
  input(/^Mật khẩu hiện tại/, 'previous');
  input(/^Mật khẩu mới/, password);
  input(/^Xác nhận mật khẩu mới/, confirm);
  click('Đổi mật khẩu');
}

describe('Personal account', () => {
  it('only sends contact fields, supports clearing a phone and refreshes the signed-in name', async () => {
    const submitted = await openProfile((url, fields) => ({ user: { ...user, ...fields } }));
    input(/^Họ và tên/, '  Hà Linh  ');
    input('Số điện thoại', '');
    click('Lưu hồ sơ');
    expect(await screen.findByRole('status')).toHaveTextContent('Đã cập nhật hồ sơ');
    expect(screen.getByRole('heading', { name: 'Hà Linh' })).toBeInTheDocument();
    click('Đóng thông báo');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(submitted).toHaveBeenCalledWith('/users/profile', { fullName: 'Hà Linh', phone: null, email: null });
  });

  it('rechecks confirmation as either new password field changes, before submit', async () => {
    const submitted = await openProfile();
    input(/^Mật khẩu mới/, 'abcdefgh');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    input(/^Xác nhận mật khẩu mới/, 'abcdefgi');
    expect(screen.getByRole('alert')).toHaveTextContent('không khớp');
    expect(screen.getByLabelText(/^Xác nhận mật khẩu mới/)).toHaveAttribute('aria-invalid', 'true');
    input(/^Mật khẩu mới/, 'abcdefgi');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    input(/^Xác nhận mật khẩu mới/, 'abcdefgh');
    expect(screen.getByRole('alert')).toHaveTextContent('không khớp');
    expect(submitted).not.toHaveBeenCalled();
  });

  it('rejects invalid phone numbers before saving', async () => {
    const submitted = await openProfile();
    input('Số điện thoại', '123');
    click('Lưu hồ sơ');
    expect(screen.getByRole('alert')).toHaveTextContent('10 chữ số');
    expect(submitted).not.toHaveBeenCalled();
  });

  it.each([
    ['abc', 'abc', '8 đến 72'],
    ['previous', 'previous', 'phải khác'],
    ['abcdefgh', 'abcdefgi', 'không khớp'],
  ])('rejects invalid new passwords (%s, %s)', async (next, confirm, message) => {
    const submitted = await openProfile();
    submitPassword(next, confirm);
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(submitted).not.toHaveBeenCalled();
  });

  it('keeps the session after an incorrect current password', async () => {
    await openProfile(() => {
      throw { isAxiosError: true, response: { status: 400, data: { error: { code: 'INVALID_CURRENT_PASSWORD' } } } };
    });
    submitPassword('different');
    expect(await screen.findByRole('alert')).toHaveTextContent('Mật khẩu hiện tại không đúng');
    expect(screen.getByText('Hà An')).toBeInTheDocument();
  });

  it('requires a new login, clears a rejected password, and accepts new credentials', async () => {
    const submitted = await openProfile((url, data) => {
      if (url === '/auth/change-password') return { passwordChanged: true };
      if (data.password !== 'different') throw { isAxiosError: true, response: { status: 401 } };
      return { user };
    });
    submitPassword('different');
    expect(await screen.findByRole('status')).toHaveTextContent('Đã đổi mật khẩu');
    expect(submitted).toHaveBeenCalledWith('/auth/change-password', {
      currentPassword: 'previous', newPassword: 'different',
    });
    input('Tên đăng nhập', 'staff');
    input('Mật khẩu', 'previous');
    click('Đăng nhập');
    expect(await screen.findByRole('alert')).toHaveTextContent('không đúng');
    expect(screen.getByLabelText('Mật khẩu')).toHaveValue('');
    input('Mật khẩu', 'different');
    click('Đăng nhập');
    expect(await screen.findByText('Hà An')).toBeInTheDocument();
    expect(submitted).toHaveBeenCalledTimes(3);
  });
});
