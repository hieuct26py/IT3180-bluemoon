import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import { Link, MemoryRouter, Routes, Route } from 'react-router-dom';
import { PaymentCollectionPage } from '../../pages/PaymentCollectionPage';
import { ReceiptPrintPage } from '../../pages/ReceiptPrintPage';
import { apiClient } from '../../services/apiClient';

const original = apiClient.defaults.adapter;
const household = {
  id: 'h1',
  householdCode: 'HK1',
  apartment: { code: '101' },
  headResident: { fullName: 'An' },
};
const invoice = {
  id: 'i1',
  invoiceCode: 'HD1',
  householdId: 'h1',
  totalAmount: 100000,
  paidAmount: 20000,
  billingPeriod: { name: 'Tháng 12' },
  status: 'PARTIAL',
};
const payment = {
  id: 'r1',
  receiptCode: 'PT-TEST',
  household,
  invoice,
  amount: 30000,
  method: 'CASH',
  payerName: 'An',
  collectedBy: { fullName: 'Bình' },
  status: 'COMPLETED',
};
const post = vi.fn();
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  post.mockReset().mockResolvedValue({ payment });
  apiClient.defaults.adapter = async (config) => {
    const results = {
      '/households': [household],
      '/invoices': [invoice],
      '/voluntary-campaigns': [{ id: 'q', code: 'Q1', name: 'Quỹ', isActive: true }],
      '/payments/r1/receipt': { receipt: payment },
    };
    const data =
      config.method === 'post'
        ? await post(config.headers.get('Idempotency-Key'), JSON.parse(config.data))
        : results[config.url];
    return { config, status: 200, data: { data, meta: { totalPages: 1 } } };
  };
});
afterEach(() => {
  cleanup();
  apiClient.defaults.adapter = original;
  vi.restoreAllMocks();
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
});
async function open(voluntary = false) {
  render(
    <MemoryRouter initialEntries={['/payments/collect']}>
      <Routes>
        <Route path="/payments/collect" element={<PaymentCollectionPage />} />
        <Route path="/receipts/:id" element={<ReceiptPrintPage />} />
      </Routes>
    </MemoryRouter>
  );
  fireEvent.click(await screen.findByText('Chọn HK1'));
  if (voluntary) fireEvent.click(screen.getByText('Đóng góp quỹ'));
  fireEvent.click(await screen.findByText(voluntary ? 'Góp quỹ Q1' : 'Thu hóa đơn HD1'));
}
function amount(value) {
  fireEvent.change(screen.getByLabelText(/Số tiền/), { target: { value } });
  fireEvent.click(screen.getByText('Kiểm tra phiếu'));
}
it('prefills the remaining amount and refuses an overpayment', async () => {
  await open();
  expect(screen.getByLabelText(/Số tiền/)).toHaveValue(80000);
  amount('80001');
  expect(screen.getByRole('alert')).toHaveTextContent('vượt quá');
  fireEvent.change(screen.getByLabelText(/Số tiền/), { target: { value: '30000' } });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(post).not.toHaveBeenCalled();
});
it('waits for confirmation and opens the returned receipt', async () => {
  await open();
  amount('30000');
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText('PT-TEST')).toBeVisible();
  expect(post).toHaveBeenCalledWith(expect.any(String), {
    householdId: 'h1',
    invoiceId: 'i1',
    amount: 30000,
    method: 'CASH',
    payerName: 'An',
  });
  expect(screen.getByText('30.000 đ')).toBeVisible();
});
it('locks the payload after a lost response and reuses the original key', async () => {
  post.mockRejectedValueOnce(new Error('Offline'));
  await open();
  amount('30000');
  fireEvent.click(screen.getByText('Xác nhận'));
  const retry = await screen.findByText('Gửi lại cùng khóa');
  expect(screen.getByLabelText(/Số tiền/)).toBeDisabled();
  fireEvent.click(retry);
  expect(await screen.findByText('PT-TEST')).toBeVisible();
  expect(post).toHaveBeenCalledTimes(2);
  expect(post.mock.calls[0][0]).toBeTruthy();
  expect(post.mock.calls[1]).toEqual(post.mock.calls[0]);
});
it('uses only feeTypeId for voluntary payments', async () => {
  await open(true);
  amount('30000');
  fireEvent.click(screen.getByText('Xác nhận'));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  expect(post.mock.calls[0][1]).toMatchObject({ feeTypeId: 'q', amount: 30000 });
  expect(post.mock.calls[0][1]).not.toHaveProperty('invoiceId');
});
it('prints a voided receipt with its status and reason', async () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  apiClient.defaults.adapter = async (config) => ({
    config,
    status: 200,
    data: { data: { receipt: { ...payment, status: 'VOIDED', voidReason: 'Sai hộ' } } },
  });
  render(
    <MemoryRouter initialEntries={['/receipts/r1']}>
      <Routes>
        <Route path="/receipts/:id" element={<ReceiptPrintPage />} />
      </Routes>
    </MemoryRouter>
  );
  expect(await screen.findByText('ĐÃ HỦY')).toBeVisible();
  expect(screen.getByText('Sai hộ')).toBeVisible();
  fireEvent.click(screen.getByText('In biên lai'));
  expect(print).toHaveBeenCalledOnce();
});
it('warns about an invoice with only an imported charge before collecting', async () => {
  const originalAdapter = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => {
    const response = await originalAdapter(config);
    if (config.url === '/invoices') {
      response.data.data = [{ ...invoice, items: [{ feeType: { category: 'UTILITY' } }] }];
    }
    return response;
  };
  await open();
  expect(screen.getByText('Chưa có phí bắt buộc')).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});
it('issues a fresh key only after a rejected payment is explicitly replaced', async () => {
  post.mockRejectedValueOnce({ response: { status: 409 } });
  await open();
  amount('30000');
  fireEvent.click(screen.getByText('Xác nhận'));
  fireEvent.click(await screen.findByText('Chọn lại'));
  fireEvent.click(await screen.findByText('Thu hóa đơn HD1'));
  amount('20000');
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText('PT-TEST')).toBeVisible();
  expect(post).toHaveBeenCalledTimes(2);
  expect(post.mock.calls[1][0]).not.toBe(post.mock.calls[0][0]);
  expect(post.mock.calls[1][1].amount).toBe(20000);
});
it('asks for reconciliation if a successful response lacks a payment id', async () => {
  post.mockResolvedValueOnce({ payment: {} });
  await open();
  amount('30000');
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText(/Máy chủ đã phản hồi nhưng thiếu mã phiếu/)).toBeVisible();
  expect(screen.queryByText('Gửi lại cùng khóa')).toBeNull();
  expect(screen.queryByText('Chọn lại')).toBeNull();
  expect(post).toHaveBeenCalledOnce();
});
it('shows the period code when the invoice period has no name', async () => {
  const receipt = { ...payment, invoice: { ...invoice, billingPeriod: { name: '', code: '2026-12' } } };
  apiClient.defaults.adapter = async (config) => ({ config, status: 200, data: { data: { receipt } } });
  render(
    <MemoryRouter initialEntries={['/receipts/r1']}>
      <Routes>
        <Route path="/receipts/:id" element={<ReceiptPrintPage />} />
      </Routes>
    </MemoryRouter>
  );
  expect(await screen.findByText('2026-12')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Về tổng quan' })).toHaveAttribute('href', '/');
  expect(screen.queryByRole('link', { name: 'Quay lại thu phí' })).toBeNull();
});
it('returns to a fresh collection form without submitting the printed payment again', async () => {
  await open();
  amount('30000');
  fireEvent.click(screen.getByText('Xác nhận'));
  const back = await screen.findByRole('link', { name: 'Quay lại thu phí' });
  expect(screen.getByText('Tháng 12')).toBeVisible();
  expect(back.closest('.print\\:hidden')).not.toBeNull();
  fireEvent.click(back);
  expect(await screen.findByText('Chọn HK1')).toBeVisible();
  expect(post).toHaveBeenCalledOnce();
});
it('returns to the original list when a receipt is opened inside the app', async () => {
  render(
    <MemoryRouter initialEntries={['/list?householdId=h1']}>
      <Routes>
        <Route path="/list" element={<Link to="/receipts/r1">Phiếu của HK1</Link>} />
        <Route path="/receipts/:id" element={<ReceiptPrintPage />} />
      </Routes>
    </MemoryRouter>
  );
  fireEvent.click(screen.getByText('Phiếu của HK1'));
  fireEvent.click(await screen.findByRole('button', { name: 'Quay lại' }));
  expect(await screen.findByText('Phiếu của HK1')).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});
