import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { apiClient } from '../../services/apiClient';

const previous = apiClient.defaults.adapter;
const entry = {
  id: 'event-1', action: 'ACCOUNT_CREATED', actor: null, createdAt: '2026-12-01T17:00:00.000Z',
  entityType: 'User', entityId: 'user-1', detail: { username: 'an' },
};

afterEach(() => {
  cleanup();
  apiClient.defaults.adapter = previous;
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
  window.history.replaceState({}, '', '/');
});

function open(role = 'ADMIN') {
  const requests = vi.fn();
  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/auth/me') {
      return { config, status: 200, data: { data: { user: { role, fullName: 'Test' } } } };
    }
    if (config.url.startsWith('/stats/')) return { config, status: 200, data: { data: { periods: [], campaigns: [] } } };
    requests(config.url, config.params);
    return { config, status: 200, data: { data: [entry], meta: { totalPages: 2 } } };
  };
  window.history.replaceState({}, '', '/audit-logs');
  render(<App />);
  return requests;
}

const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const findEvent = () => screen.findByRole('cell', { name: 'Tạo tài khoản' });

describe('Audit log', () => {
  it.each(['STAFF', 'ACCOUNTANT'])('rejects %s even on a direct URL', async (role) => {
    const requests = open(role);
    expect(await screen.findByText('Tổng quan hệ thống BlueMoon')).toBeInTheDocument();
    expect(screen.queryByText('Nhật ký kiểm toán')).toBeNull();
    expect(requests).not.toHaveBeenCalled();
  });

  it('includes the full local calendar day and retains filters across pages', async () => {
    const requests = open();
    await findEvent();
    fill('Từ ngày', '2026-12-02');
    fill('Đến ngày', '2026-12-02');
    fill('Mã hành động', 'ACCOUNT_CREATED');
    fill('Loại đối tượng', 'User');
    click('Lọc nhật ký');
    await findEvent();
    click('Sau');
    await waitFor(() => expect(requests).toHaveBeenLastCalledWith('/audit-logs', {
      action: 'ACCOUNT_CREATED', entityType: 'User', page: 2, limit: 20,
      from: '2026-12-02T00:00:00.000+07:00', to: '2026-12-02T23:59:59.999+07:00',
    }));
    click('Xóa lọc');
    await waitFor(() => expect(requests).toHaveBeenLastCalledWith('/audit-logs', { page: 1, limit: 20 }));
  });

  it('does not submit reversed dates', async () => {
    const requests = open();
    await findEvent();
    fill('Từ ngày', '2026-12-10');
    fill('Đến ngày', '2026-12-01');
    click('Lọc nhật ký');
    expect(screen.getByRole('alert')).toHaveTextContent('Ngày kết thúc');
    expect(requests).toHaveBeenCalledTimes(1);
  });

  it('hides previous events on a rejected filter and retries with the same actor', async () => {
    const requests = open();
    await findEvent();
    const adapter = apiClient.defaults.adapter;
    const actorId = 'c06aa80f-f01a-4aa5-9ec8-674a544b3f49';
    apiClient.defaults.adapter = vi.fn(adapter).mockRejectedValueOnce({ response: { status: 403 } });
    fill('Mã người thực hiện', actorId);
    click('Lọc nhật ký');
    expect(await screen.findByRole('alert')).toHaveTextContent('không có quyền');
    expect(screen.queryByRole('cell', { name: 'Tạo tài khoản' })).toBeNull();
    click('Thử lại');
    await findEvent();
    expect(requests).toHaveBeenLastCalledWith('/audit-logs', { actorId, page: 1, limit: 20 });
  });

  it('renders system events and their detail locally, with no extra API call', async () => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; };
    const requests = open();
    await findEvent();
    click('Xem');
    const detail = within(screen.getByRole('dialog'));
    expect(detail.getByText('Hệ thống')).toBeInTheDocument();
    expect(detail.getByText(/"username": "an"/)).toBeInTheDocument();
    click('Đóng hộp thoại');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(requests).toHaveBeenCalledTimes(1);
  });
});
