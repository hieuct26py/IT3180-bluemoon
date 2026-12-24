import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { BillingPeriodListPage } from '../../pages/BillingPeriodListPage';
import { BillingPeriodDetailPage } from '../../pages/BillingPeriodDetailPage';
import { InvoiceDetailPage } from '../../pages/InvoiceDetailPage';
import { financeService as api } from '../../services/financeService';
let role;
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { role } }) }));
const period = {
  id: 'p1',
  code: '2026-12',
  name: 'Tháng 12',
  status: 'OPEN',
  dueDate: '2026-12-31',
};
const invoice = {
  id: 'i1',
  invoiceCode: 'HD01',
  billingPeriod: period,
  billingPeriodId: 'p1',
  household: { householdCode: 'HK01' },
  totalAmount: 100000,
  paidAmount: 20000,
  status: 'PARTIAL',
  items: [{ id: 'i', quantity: 20, unitPrice: 5000, amount: 100000, feeName: 'Dịch vụ' }],
};
const page = (rows) => ({ rows, totalPages: 1, total: rows.length });
beforeEach(() => {
  role = 'ACCOUNTANT';
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.spyOn(api, 'period').mockResolvedValue(period);
  vi.spyOn(api, 'periods').mockResolvedValue(page([period]));
  vi.spyOn(api, 'invoices').mockResolvedValue(page([invoice]));
  vi.spyOn(api, 'invoice').mockResolvedValue(invoice);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
});
function open(url = '/billing-periods/p1') {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/billing-periods" element={<BillingPeriodListPage />} />
        <Route path="/billing-periods/:id" element={<BillingPeriodDetailPage />} />
        <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}
it('keeps a duplicate month error in the creation dialog', async () => {
  const create = vi.spyOn(api, 'createPeriod').mockRejectedValue(new Error('Kỳ đã tồn tại'));
  open('/billing-periods');
  fireEvent.click(await screen.findByText('Tạo kỳ thu'));
  fireEvent.change(screen.getByLabelText(/Tháng thu/), { target: { value: '2026-12' } });
  fireEvent.change(screen.getByLabelText(/Hạn nộp/), { target: { value: '2026-12-31' } });
  fireEvent.click(screen.getByText('Lưu kỳ thu'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Kỳ đã tồn tại');
  expect(create).toHaveBeenCalledWith({ year: 2026, month: 12, dueDate: '2026-12-31' });
});
it('lets staff view the ledger but hides both write actions', async () => {
  role = 'STAFF';
  open();
  expect(await screen.findByText('80.000 đ')).toBeVisible();
  expect(screen.queryByText('Chốt sổ')).toBeNull();
  expect(screen.queryByText('Phát hành hóa đơn')).toBeNull();
});
it('shows the historical price and debt from the invoice detail', async () => {
  open();
  fireEvent.click(await screen.findByText('HD01'));
  expect(await screen.findByText('5.000 đ')).toBeVisible();
  expect(screen.getByText('80.000 đ')).toBeVisible();
  expect(api.invoice).toHaveBeenCalledWith('i1', expect.anything());
});
it('explains missing fees before generating and reports created or updated invoices', async () => {
  const generate = vi.spyOn(api, 'generate').mockResolvedValue(2);
  open();
  fireEvent.click(await screen.findByText('Phát hành hóa đơn'));
  expect(generate).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog')).toHaveTextContent(/bổ sung.*phí bắt buộc còn thiếu/i);
  fireEvent.click(screen.getByText('Xác nhận'));
  await waitFor(() => expect(generate).toHaveBeenCalledWith('p1', true));
  expect(await screen.findByText('Đã tạo hoặc cập nhật 2 hóa đơn.')).toBeVisible();
});
it('re-reads the period and hides generation after closing', async () => {
  const close = vi.spyOn(api, 'closePeriod').mockResolvedValue({});
  api.period.mockResolvedValueOnce(period).mockResolvedValue({ ...period, status: 'CLOSED' });
  open();
  fireEvent.click(await screen.findByText('Chốt sổ'));
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText(/Đã chốt · Hạn nộp/)).toBeVisible();
  expect(close).toHaveBeenCalledWith('p1');
  expect(screen.getByText('Đã chốt sổ kỳ thu.')).toBeVisible();
  expect(screen.queryByText('Phát hành hóa đơn')).toBeNull();
});
it('keeps outstanding invoices accessible after the period closes', async () => {
  api.period.mockResolvedValue({ ...period, status: 'CLOSED' });
  open();
  expect(await screen.findByText(/Đã chốt/)).toBeVisible();
  expect(screen.queryByText('Chốt sổ')).toBeNull();
  expect(screen.queryByText('Phát hành hóa đơn')).toBeNull();
  fireEvent.click(await screen.findByText('HD01'));
  expect(await screen.findByText('Còn nợ')).toBeVisible();
  expect(screen.getByText('80.000 đ')).toBeVisible();
});
it('keeps the generation dialog open on conflict and never reports success', async () => {
  const generate = vi.spyOn(api, 'generate').mockRejectedValue(new Error('Không có hộ mới'));
  open();
  fireEvent.click(await screen.findByText('Phát hành hóa đơn'));
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Không có hộ mới');
  expect(generate).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/Đã tạo hoặc cập nhật/)).toBeNull();
});
it('does not offer period creation to staff', async () => {
  role = 'STAFF';
  open('/billing-periods');
  expect(await screen.findByRole('link', { name: 'Tháng 12' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Tạo kỳ thu' })).toBeNull();
});

it('shows the apartment when available and keeps households without an apartment visible', async () => {
  api.invoices.mockResolvedValueOnce(page([
    invoice,
    {
      ...invoice,
      id: 'i2',
      invoiceCode: 'HD02',
      household: { householdCode: 'HK02', apartment: { code: 'P1205' } },
    },
  ]));
  open();
  expect(await screen.findByText('HK01')).toBeVisible();
  expect(screen.getByText('HK02')).toBeVisible();
  expect(screen.getByText('Căn hộ P1205')).toBeVisible();
});
it('does not report a successful close if the request fails', async () => {
  vi.spyOn(api, 'closePeriod').mockRejectedValue(new Error('Chưa thể chốt'));
  open();
  fireEvent.click(await screen.findByText('Chốt sổ'));
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Chưa thể chốt');
  expect(screen.queryByText('Đã chốt sổ kỳ thu.')).toBeNull();
  expect(api.period).toHaveBeenCalledTimes(1);
});

const water = {
  id: 'w1',
  feeName: 'Tiền nước',
  feeType: { category: 'UTILITY' },
  quantity: 13,
  unitPrice: 130000,
  amount: 130000,
};
it('refreshes the balance when mandatory fees are added to a partially paid utility invoice', async () => {
  const original = { ...invoice, totalAmount: 130000, items: [water] };
  const updated = {
    ...original,
    totalAmount: 230000,
    items: [water, { ...invoice.items[0], feeType: { category: 'MANDATORY' } }],
  };
  api.invoices.mockResolvedValueOnce(page([original])).mockResolvedValue(page([updated]));
  vi.spyOn(api, 'generate').mockResolvedValue(1);
  open();
  expect(await screen.findByText('Chưa có phí bắt buộc')).toBeVisible();
  expect(screen.getByText('110.000 đ')).toBeVisible();
  fireEvent.click(screen.getByText('Phát hành hóa đơn'));
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText('Đã tạo hoặc cập nhật 1 hóa đơn.')).toBeVisible();
  expect(await screen.findByText('210.000 đ')).toBeVisible();
  expect(screen.getByText('20.000 đ')).toBeVisible();
  expect(screen.queryByText('Chưa có phí bắt buộc')).toBeNull();
});
it.each(['UTILITY', 'PARKING'])('flags an invoice containing only %s charges', async (category) => {
  const partial = {
    ...invoice,
    totalAmount: 130000,
    items: [{ ...water, feeType: { category } }],
  };
  api.invoices.mockResolvedValueOnce(page([partial]));
  api.invoice.mockResolvedValueOnce(partial);
  open();
  expect(await screen.findByText('Chưa có phí bắt buộc')).toBeVisible();
  fireEvent.click(screen.getByText('HD01'));
  expect(await screen.findByText('Còn nợ')).toBeVisible();
  expect(screen.getByText('Chưa có phí bắt buộc')).toBeVisible();
  expect(screen.getByText('110.000 đ')).toBeVisible();
});
it('shows the imported utility total once without treating it as a price per unit', async () => {
  api.invoice.mockResolvedValueOnce({
    ...invoice,
    totalAmount: 230000,
    items: [{ ...invoice.items[0], feeType: { category: 'MANDATORY' } }, water],
  });
  open('/invoices/i1');
  expect(await screen.findByText('Tiền nước')).toBeVisible();
  expect(screen.getByText('Theo bảng kê')).toBeVisible();
  expect(screen.getByText('130.000 đ')).toBeVisible();
  expect(screen.getByText('5.000 đ')).toBeVisible();
  expect(screen.queryByText('Chưa có phí bắt buộc')).toBeNull();
});
