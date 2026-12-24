import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { PaymentHistoryPage } from '../../pages/PaymentHistoryPage';
import { VoidPaymentPage } from '../../pages/VoidPaymentPage';
import { financeService as api } from '../../services/financeService';

let role;
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { role } }) }));
const active = {
  id: 'a',
  receiptCode: 'PT-A',
  amount: 30000,
  household: { id: 'h', householdCode: 'HK1' },
  payerName: 'An',
  status: 'COMPLETED',
  invoice: { id: 'i' },
};
const canceled = {
  ...active,
  id: 'c',
  status: 'VOIDED',
  receiptCode: 'PT-C',
  voidReason: 'Sai mã hộ',
};
const list = (rows) => ({ rows, total: rows.length, totalPages: 1 });
beforeEach(() => {
  role = 'ACCOUNTANT';
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.spyOn(api, 'payments').mockResolvedValue(list([active, canceled]));
  vi.spyOn(api, 'history').mockResolvedValue(list([active]));
  vi.spyOn(api, 'receipt').mockResolvedValue(active);
  vi.spyOn(api, 'voidPayment').mockResolvedValue({});
  vi.spyOn(api, 'invoice').mockResolvedValue({
    invoiceCode: 'HD1',
    paidAmount: 20000,
    totalAmount: 100000,
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
});
function open(url = '/payments/history') {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/payments/history" element={<PaymentHistoryPage />} />
        <Route path="/payments/:id/void" element={<VoidPaymentPage />} />
        <Route path="/payments/voided" element={<VoidPaymentPage />} />
      </Routes>
    </MemoryRouter>
  );
}
it('staff can reprint but cannot void a payment', async () => {
  role = 'STAFF';
  open();
  expect(await screen.findByText('PT-A')).toHaveAttribute('href', '/receipts/a');
  expect(screen.queryByText('Hủy phiếu')).toBeNull();
  expect(screen.getByText('Đã hủy', { selector: 'span' })).toBeVisible();
});
it('loads only payments of the chosen household', async () => {
  open('/payments/history?householdId=h');
  expect(await screen.findByText('PT-A')).toBeVisible();
  expect(api.history).toHaveBeenCalledWith(
    'h',
    expect.objectContaining({ page: 1 }),
    expect.anything()
  );
  expect(api.payments).not.toHaveBeenCalled();
});
it('filters the void register and shows the saved reason', async () => {
  api.payments.mockResolvedValue(list([canceled]));
  open('/payments/voided');
  expect(await screen.findByText('Sai mã hộ')).toBeVisible();
  expect(api.payments).toHaveBeenCalledWith(
    expect.objectContaining({ status: 'VOIDED' }),
    expect.anything()
  );
});
it('rejects whitespace, confirms once and reads the updated balance after cancellation', async () => {
  open();
  fireEvent.click(await screen.findByText('Hủy phiếu'));
  const field = await screen.findByLabelText(/Lý do hủy/);
  fireEvent.change(field, { target: { value: '   ' } });
  fireEvent.click(screen.getByText('Hủy phiếu'));
  expect(await screen.findByRole('alert')).toHaveTextContent('3 đến 500');
  expect(api.voidPayment).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: ' Sai hộ ' } });
  fireEvent.click(screen.getByText('Hủy phiếu'));
  expect(api.voidPayment).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText('80.000 đ')).toBeVisible();
  expect(api.voidPayment).toHaveBeenCalledWith('a', 'Sai hộ');
  expect(api.voidPayment).toHaveBeenCalledOnce();
  expect(screen.queryByText('Hủy phiếu')).toBeNull();
});
it('does not allow a second cancellation on a deep link', async () => {
  api.receipt.mockResolvedValue(canceled);
  open('/payments/c/void');
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Sai mã hộ'));
  expect(screen.queryByText('Hủy phiếu')).toBeNull();
});
it('reloads the actual cancellation reason if someone else already voided the payment', async () => {
  api.receipt.mockResolvedValueOnce(active).mockResolvedValue({
    ...active, status: 'VOIDED', voidReason: 'Thu sai số tiền',
  });
  api.voidPayment.mockRejectedValueOnce({
    response: { status: 409, data: { error: { code: 'PAYMENT_ALREADY_VOIDED' } } },
  });
  open('/payments/a/void');
  fireEvent.change(await screen.findByLabelText(/Lý do hủy/), { target: { value: 'Sai tên' } });
  fireEvent.click(screen.getByText('Hủy phiếu'));
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText(/Thu sai số tiền/)).toBeVisible();
  expect(screen.queryByText('Hủy phiếu')).toBeNull();
  expect(api.voidPayment).toHaveBeenCalledOnce();
  expect(await screen.findByText('80.000 đ')).toBeVisible();
});
it('clears a failed cancellation message when the reason changes and waits for confirmation', async () => {
  api.voidPayment.mockRejectedValueOnce(new Error('Không thể hủy phiếu lúc này.'));
  open('/payments/a/void');
  const reason = await screen.findByLabelText(/Lý do hủy/);
  fireEvent.change(reason, { target: { value: 'Sai tên' } });
  fireEvent.click(screen.getByText('Hủy phiếu'));
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Không thể hủy phiếu lúc này.');
  fireEvent.click(screen.getByRole('button', { name: 'Hủy' }));
  expect(reason).toHaveAttribute('aria-invalid', 'true');

  fireEvent.change(reason, { target: { value: 'Sai mã hộ' } });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(reason).not.toHaveAttribute('aria-invalid');
  fireEvent.click(screen.getByText('Hủy phiếu'));
  expect(api.voidPayment).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText('80.000 đ')).toBeVisible();
  expect(api.voidPayment).toHaveBeenCalledTimes(2);
  expect(api.voidPayment).toHaveBeenLastCalledWith('a', 'Sai mã hộ');
});
