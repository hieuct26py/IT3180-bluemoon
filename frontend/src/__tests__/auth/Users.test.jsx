import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { apiClient } from '../../services/apiClient';

const previous = apiClient.defaults.adapter;
const admin = { id: 'a', username: 'admin', fullName: 'An', role: 'ADMIN', status: 'ACTIVE' };
const member = { id: 'b', username: 'staff', fullName: 'Bình', role: 'STAFF', status: 'ACTIVE' };

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});

afterEach(() => {
  cleanup();
  apiClient.defaults.adapter = previous;
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
  window.history.replaceState({}, '', '/');
});

function open(role = 'ADMIN', status = 'ACTIVE', firstPage) {
  const requests = vi.fn();
  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/auth/me') return { config, status: 200, data: { data: { user: { ...admin, role } } } };
    if (config.url.startsWith('/stats/')) return { config, status: 200, data: { data: { periods: [], campaigns: [] } } };
    requests(config.method, config.url, config.data ? JSON.parse(config.data) : config.params);
    if (firstPage && requests.mock.calls.length === 1) return { config, status: 200, data: firstPage };
    return { config, status: 200, data: { data: [admin, { ...member, status }], meta: { totalPages: 2 } } };
  };
  window.history.replaceState({}, '', '/users');
  render(<App />);
  return requests;
}

it.each([
  { data: null, meta: { totalPages: 2 } },
  { data: [member], meta: {} },
  { data: [member], meta: { totalPages: -1 } },
])('shows a retry action for a malformed user list instead of displaying it', async (invalid) => {
  const requests = open('ADMIN', 'ACTIVE', invalid);
  expect(await screen.findByRole('alert')).toHaveTextContent('Không thể tải danh sách');
  expect(screen.queryByText('Bình')).toBeNull();
  click('Thử lại');
  expect(await screen.findByText('Bình')).toBeInTheDocument();
  expect(requests).toHaveBeenCalledTimes(2);
});

const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('User administration', () => {
  it.each(['STAFF', 'ACCOUNTANT'])('blocks direct access for %s before requesting the list', async (role) => {
    const requests = open(role);
    expect(await screen.findByText('Tổng quan hệ thống BlueMoon')).toBeInTheDocument();
    expect(requests).not.toHaveBeenCalled();
    expect(screen.queryByText('Quản lý tài khoản')).not.toBeInTheDocument();
  });

  it('combines server filters and resets the page after a search', async () => {
    const requests = open();
    await screen.findByText('Bình');
    click('Sau');
    await waitFor(() => expect(requests).toHaveBeenCalledWith('get', '/users', { page: 2, limit: 20 }));
    fill('Vai trò', 'STAFF');
    fill('Trạng thái', 'ACTIVE');
    fill('Tìm tên, tài khoản hoặc email', 'staff');
    await waitFor(() => expect(requests).toHaveBeenLastCalledWith('get', '/users', {
      role: 'STAFF', status: 'ACTIVE', search: 'staff', page: 1, limit: 20,
    }));
  });

  it('prevents self-management and asks before changing a role', async () => {
    const requests = open();
    await screen.findByText('Bình');
    expect(screen.queryByRole('button', { name: 'Khóa admin' })).toBeNull();
    expect(screen.queryByLabelText('Vai trò của admin')).toBeNull();
    fill('Vai trò của staff', 'ACCOUNTANT');
    click('Hủy');
    expect(requests).toHaveBeenCalledTimes(1);
    fill('Vai trò của staff', 'ACCOUNTANT');
    click('Xác nhận');
    await waitFor(() => expect(requests).toHaveBeenCalledWith('patch', '/users/b/role', { role: 'ACCOUNTANT' }));
  });

  it('keeps the latest search when a slower response arrives after it', async () => {
    open();
    await screen.findByText('Bình');
    let finish;
    const pending = new Promise((resolve) => { finish = resolve; });
    const query = vi.fn(async (config) => {
      if (config.params.search === 'an') await pending;
      const row = config.params.search === 'an' ? admin : { ...member, fullName: 'Anh' };
      return { config, status: 200, data: { data: [row], meta: { totalPages: 1 } } };
    });
    apiClient.defaults.adapter = query;
    const search = 'Tìm tên, tài khoản hoặc email';
    fill(search, 'a');
    fill(search, 'an');
    expect(screen.getByLabelText(search)).toHaveValue('an');
    await waitFor(() => expect(query).toHaveBeenCalledTimes(1));
    expect(query.mock.calls[0][0].params.search).toBe('an');
    fill(search, 'anh');
    expect(await screen.findByText('Anh')).toBeInTheDocument();
    await act(async () => { finish(); await pending; });
    expect(within(screen.getByRole('table')).queryByText('An')).toBeNull();
    expect(screen.getByText('Anh')).toBeInTheDocument();
  });

  it('prevents duplicate changes and keeps the dialog open on failure', async () => {
    open();
    await screen.findByText('Bình');
    let rejectRequest;
    const pending = new Promise((_, reject) => { rejectRequest = reject; });
    const adapter = vi.fn(() => pending);
    apiClient.defaults.adapter = adapter;
    fill('Vai trò của staff', 'ACCOUNTANT');
    click('Xác nhận');
    const saving = screen.getByRole('button', { name: 'Đang lưu…' });
    expect(saving).toBeDisabled();
    fireEvent.click(saving);
    const dialog = screen.getByRole('dialog');
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog).toBeInTheDocument();
    await waitFor(() => expect(adapter).toHaveBeenCalledTimes(1));
    rejectRequest(new Error('offline'));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Chưa thể xác nhận');
    expect(within(dialog).getByRole('button', { name: 'Hủy' })).toHaveFocus();
    click('Hủy');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Vai trò của staff')).toHaveValue('STAFF');
  });

  it.each([['ACTIVE', 'Khóa', 'DISABLED'], ['DISABLED', 'Mở khóa', 'ACTIVE']])(
    'confirms the transition from %s', async (status, label, next) => {
      const requests = open('ADMIN', status);
      await screen.findByText('Bình');
      click(label + ' staff');
      expect(within(screen.getByRole('dialog')).getByText(/Bình/)).toBeInTheDocument();
      expect(requests).toHaveBeenCalledTimes(1);
      click('Xác nhận');
      await waitFor(() => expect(requests).toHaveBeenCalledWith('patch', '/users/b/status', { status: next }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
  );

  it('creates a staff account with blank optional fields omitted as null', async () => {
    const requests = open();
    await screen.findByText('Bình');
    click('Tạo tài khoản');
    fill(/^Họ và tên/, 'Ngọc');
    fill(/^Tên đăng nhập/, 'ngoc');
    fill(/^Mật khẩu ban đầu/, 'temporary-example');
    click('Lưu tài khoản');
    await waitFor(() => expect(requests).toHaveBeenCalledWith('post', '/users', {
      fullName: 'Ngọc', username: 'ngoc', password: 'temporary-example', email: null, phone: null, role: 'STAFF',
    }));
    expect(await screen.findByText('Đã tạo tài khoản.')).toBeInTheDocument();
  });
});
