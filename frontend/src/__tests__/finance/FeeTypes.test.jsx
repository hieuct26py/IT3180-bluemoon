import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { apiClient } from '../../services/apiClient';

const original = apiClient.defaults.adapter;
const fee = {
  id: 's',
  code: 'SERVICE_FEE',
  name: 'Dịch vụ',
  category: 'MANDATORY',
  calculationMethod: 'BY_AREA',
  unitPrice: 5000,
  unit: 'VND/m2',
  isActive: true,
};
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  apiClient.defaults.adapter = original;
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
  window.history.replaceState({}, '', '/');
});
function open(role, path = '/fee-types', extraEvents = []) {
  const calls = vi.fn();
  apiClient.defaults.adapter = async (config) => {
    const { url, method } = config;
    calls(method, url, config.data ? JSON.parse(config.data) : config.params);
    const data =
      url === '/auth/me'
        ? { user: { id: 'a', role, fullName: 'Test' } }
        : url === '/audit-logs'
          ? [
              ...extraEvents,
              {
                id: 'x',
                actor: { fullName: 'Quản trị viên A' },
                createdAt: '2026-12-20T18:00:00Z',
                detail: { action: 'FEE_PRICE_UPDATED', previousUnitPrice: 3500, newUnitPrice: 5000, code: fee.code },
              },
              {
                id: 'y',
                actor: null,
                createdAt: '2026-12-21T01:00:00Z',
                detail: { action: 'FEE_TYPE_DEACTIVATED', code: 'OLD' },
              },
            ]
          : [fee];
    return { config, status: 200, data: { data, meta: { totalPages: 1 } } };
  };
  window.history.replaceState({}, '', path);
  render(<App />);
  return calls;
}
it('gives staff read-only access and supports inactive fees', async () => {
  const calls = open('STAFF');
  expect(await screen.findByText('5.000 đ / m²')).toBeVisible();
  expect(screen.queryByText('Thêm khoản thu')).toBeNull();
  expect(screen.queryByText('Chỉnh sửa')).toBeNull();
  fireEvent.change(screen.getByLabelText('Áp dụng'), { target: { value: 'false' } });
  await waitFor(() =>
    expect(calls).toHaveBeenCalledWith(
      'get',
      '/fee-types',
      expect.objectContaining({ isActive: 'false' })
    )
  );
});
it('clears the category, inactive status and pending search together', async () => {
  const calls = open('STAFF');
  const category = await screen.findByLabelText('Nhóm khoản thu');
  const status = screen.getByLabelText('Áp dụng');
  const input = screen.getByRole('searchbox');
  const reset = screen.getByRole('button', { name: 'Xóa bộ lọc' });
  expect(reset).toBeDisabled();
  fireEvent.change(category, { target: { value: 'PARKING' } });
  fireEvent.change(status, { target: { value: 'false' } });
  fireEvent.change(input, { target: { value: 'Xe' } });
  fireEvent.click(reset);
  await waitFor(() => expect(calls).toHaveBeenLastCalledWith(
    'get', '/fee-types', { page: 1, limit: 20 }
  ));
  expect(category).toHaveValue('');
  expect(status).toHaveValue('');
  expect(input).toHaveValue('');
  expect(reset).toBeDisabled();
  expect(await screen.findByText('Dịch vụ')).toBeInTheDocument();
});

it('shows input immediately but only sends the last search in a typing burst', async () => {
  const calls = open('STAFF');
  const input = await screen.findByLabelText('Tìm theo tên hoặc mã khoản thu');
  fireEvent.change(input, { target: { value: 'DV' } });
  fireEvent.change(input, { target: { value: 'DV01' } });
  expect(input).toHaveValue('DV01');
  await waitFor(() => expect(calls).toHaveBeenCalledWith(
    'get', '/fee-types', expect.objectContaining({ search: 'DV01', page: 1 })
  ));
  expect(calls.mock.calls.some(([, , params]) => params?.search === 'DV')).toBe(false);
});

it('blocks invalid service charges and saves an in-range price without changing the code', async () => {
  const calls = open('ACCOUNTANT');
  fireEvent.click(await screen.findByRole('button', { name: 'Chỉnh sửa Dịch vụ' }));
  expect(screen.getByLabelText('Cách tính')).toBeDisabled();
  const price = screen.getByLabelText(/Đơn giá \(đ\)/);
  fireEvent.change(price, { target: { value: '16501' } });
  fireEvent.click(screen.getByText('Lưu khoản thu'));
  expect(await screen.findByRole('alert')).toHaveTextContent('16.500');
  expect(calls).not.toHaveBeenCalledWith('patch', expect.anything(), expect.anything());
  fireEvent.change(price, { target: { value: '6500' } });
  fireEvent.click(screen.getByText('Đang áp dụng', { selector: 'label' }));
  fireEvent.click(screen.getByText('Lưu khoản thu'));
  await waitFor(() =>
    expect(calls).toHaveBeenCalledWith(
      'patch',
      '/fee-types/s',
      expect.objectContaining({ unitPrice: 6500, isActive: false })
    )
  );
  expect(calls.mock.calls.find(([method]) => method === 'patch')[2]).not.toHaveProperty('code');
});
it('validates the management rate and saves a new area-based fee in whole dong', async () => {
  const calls = open('ADMIN');
  fireEvent.click(await screen.findByRole('button', { name: 'Thêm khoản thu' }));
  const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fill(/^Mã khoản thu/, 'management_fee');
  fill(/^Tên khoản thu/, 'Phí quản lý');
  fill(/^Đơn giá/, '6999');
  fill('Đơn vị', 'm²');
  const save = screen.getByRole('button', { name: 'Lưu khoản thu' });
  fireEvent.click(save);
  expect(await screen.findByRole('alert')).toHaveTextContent('diện tích');
  fill('Cách tính', 'BY_AREA');
  fireEvent.click(save);
  expect(screen.getByRole('alert')).toHaveTextContent('7.000');
  expect(calls.mock.calls.some(([method]) => method === 'post')).toBe(false);
  fill(/^Đơn giá/, '7000');
  fireEvent.click(save);
  await waitFor(() => expect(calls).toHaveBeenCalledWith('post', '/fee-types', {
    code: 'MANAGEMENT_FEE', name: 'Phí quản lý', category: 'MANDATORY',
    calculationMethod: 'BY_AREA', unitPrice: 7000, unit: 'm²', isActive: true,
  }));
  expect(await screen.findByText('Đã lưu khoản thu.')).toBeVisible();
});

it('keeps an unsaved fee open for correction after a duplicate code conflict', async () => {
  open('ACCOUNTANT');
  fireEvent.click(await screen.findByRole('button', { name: 'Thêm khoản thu' }));
  const input = screen.getByLabelText(/^Mã khoản thu/);
  fireEvent.change(input, { target: { value: 'DUPLICATE_FEE' } });
  fireEvent.change(screen.getByLabelText(/^Tên khoản thu/), { target: { value: 'Phí vệ sinh' } });
  apiClient.defaults.adapter = vi.fn().mockRejectedValue({
    isAxiosError: true, response: { status: 409, data: { error: { message: 'Mã khoản thu đã tồn tại.' } } },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu khoản thu' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('đã tồn tại');
  expect(input).toHaveValue('DUPLICATE_FEE');
  expect(screen.getByRole('button', { name: 'Lưu khoản thu' })).toBeEnabled();
});
it('shows both prices from filtered audit events for administrators', async () => {
  const calls = open('ADMIN', '/fee-types/history');
  expect(await screen.findByText('3.500 đ')).toBeVisible();
  expect(screen.getByText('5.000 đ')).toBeVisible();
  expect(screen.getByText('Đổi đơn giá')).toBeVisible();
  expect(screen.getByText('Ngừng áp dụng')).toBeVisible();
  expect(calls).toHaveBeenCalledWith(
    'get',
    '/audit-logs',
    expect.objectContaining({ action: 'FEE_PRICE_UPDATED', entityType: 'FeeType' })
  );
});
it.each(['ACCOUNTANT', 'STAFF'])('keeps the administrative audit stream private for %s', async (role) => {
  const calls = open(role, '/fee-types/history');
  await waitFor(() => expect(location.pathname).toBe('/'));
  expect(calls.mock.calls.some(([, url]) => url === '/audit-logs')).toBe(false);
});

it.each([
  [25000, '25.000 đ'],
  [0, '0 đ'],
])('shows the suggested contribution on a new campaign event (%i)', async (amount, label) => {
  open('ADMIN', '/fee-types/history', [
    {
      id: 'fund',
      actor: null,
      createdAt: '2026-12-21T01:00:00Z',
      detail: { action: 'VOLUNTARY_CAMPAIGN_CREATED', code: 'QH', suggestedUnitPrice: amount },
    },
  ]);
  expect(await screen.findByText('Tạo quỹ tự nguyện')).toBeVisible();
  expect(screen.getByText(label)).toBeVisible();
  expect(screen.getByText('Mức gợi ý')).toBeVisible();
  expect(screen.getByText('Đổi đơn giá')).toBeVisible();
});
