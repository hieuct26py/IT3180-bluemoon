import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Layout } from '../../components/Layout';
import * as auth from '../../context/AuthContext';

function show(path, role = 'STAFF') {
  vi.spyOn(auth, 'useAuth').mockReturnValue({ user: { fullName: 'An', role } });
  render(<MemoryRouter initialEntries={[path]}><Layout>Nội dung</Layout></MemoryRouter>);
}

afterEach(() => {
  vi.restoreAllMocks();
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
});

describe('Navigation', () => {
  it.each([
    ['ADMIN', true, true],
    ['ACCOUNTANT', true, false],
    ['STAFF', false, true],
  ])('shows the correct export links for %s', (role, financial, authority) => {
    show('/', role);
    const reports = screen.queryByRole('link', { name: 'Xuất báo cáo' });
    const residents = screen.queryByRole('link', { name: 'Xuất cơ quan chức năng' });
    expect(reports?.getAttribute('href') ?? null).toBe(financial ? '/reports/export' : null);
    expect(residents?.getAttribute('href') ?? null).toBe(authority ? '/reports/authority' : null);
  });

  it('links the household detail page back to the list without showing the ID', () => {
    show('/households/123?tab=members');
    const path = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(path).getByRole('link', { name: 'Hộ khẩu' })).toHaveAttribute('href', '/households');
    expect(within(path).getByText('Chi tiết hộ khẩu')).toHaveAttribute('aria-current', 'page');
    expect(path).not.toHaveTextContent('123');
  });

  it('uses the exact history route, not its parent', () => {
    show('/residents/history');
    const path = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(path).toHaveTextContent('Biến động nhân khẩu');
    expect(screen.getByRole('link', { name: 'Nhân khẩu' })).not.toHaveAttribute('aria-current');
  });

  it('does not expose hidden entries through breadcrumbs', () => {
    show('/reports/export');
    expect(screen.queryByText('Xuất báo cáo')).not.toBeInTheDocument();
  });

  it('blocks duplicate logout requests and lets the user retry after a failure', async () => {
    let reject;
    const logout = vi.fn()
      .mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }))
      .mockResolvedValue(undefined);
    vi.spyOn(auth, 'useAuth').mockReturnValue({ user: { role: 'STAFF' }, logout });
    render(<MemoryRouter><Layout>Nội dung</Layout></MemoryRouter>);
    const button = screen.getByRole('button', { name: 'Đăng xuất' });
    fireEvent.click(button);
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(logout).toHaveBeenCalledTimes(1);
    reject(new Error('offline'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa xác nhận được đăng xuất');
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(await screen.findByRole('button', { name: 'Đăng xuất' })).toBeEnabled();
    expect(logout).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('closes the mobile menu on navigation and on dismissal', () => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
    show('/');
    const open = screen.getByRole('button', { name: 'Mở menu điều hướng' });
    fireEvent.click(open);
    expect(open).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(within(screen.getByRole('dialog')).getByText('Hộ khẩu'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(open).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(open);
    fireEvent.click(screen.getByRole('button', { name: 'Đóng menu' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
