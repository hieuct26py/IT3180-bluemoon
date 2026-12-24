import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { PaymentCollectionPage } from '../../pages/PaymentCollectionPage';
import { apiClient } from '../../services/apiClient';

const original = apiClient.defaults.adapter;
const household = { id: 'h1', householdCode: 'HK1', headResident: { fullName: 'An' } };
const invoice = {
  id: 'i1',
  invoiceCode: 'HD1',
  householdId: 'h1',
  totalAmount: 100000,
  paidAmount: 20000,
  billingPeriod: { name: 'Tháng 12' },
  status: 'PARTIAL',
};
function ReceiptTarget() {
  const { pathname, state } = useLocation();
  const action = useNavigationType();
  return <Link to="/payments/collect" replace data-action={action} data-collect={state?.fromCollection}>{pathname}</Link>;
}
const post = vi.fn();
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  post.mockReset().mockResolvedValue({ payment: { id: 'r1' } });
  apiClient.defaults.adapter = async (config) => {
    const results = {
      '/households': [household],
      '/invoices': [invoice],
      '/voluntary-campaigns': [{ id: 'q', code: 'Q1', name: 'Quỹ', isActive: true }],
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
        <Route path="/receipts/:id" element={<ReceiptTarget />} />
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
  expect(await screen.findByRole('link', { name: '/receipts/r1' })).toBeVisible();
  expect(post).toHaveBeenCalledWith(expect.any(String), {
    householdId: 'h1',
    invoiceId: 'i1',
    amount: 30000,
    method: 'CASH',
    payerName: 'An',
  });
});
it('locks the payload after a lost response and reuses the original key', async () => {
  post.mockRejectedValueOnce(new Error('Offline'));
  await open();
  amount('30000');
  fireEvent.click(screen.getByText('Xác nhận'));
  const retry = await screen.findByText('Gửi lại cùng khóa');
  expect(screen.getByLabelText(/Số tiền/)).toBeDisabled();
  fireEvent.click(retry);
  expect(await screen.findByRole('link', { name: '/receipts/r1' })).toBeVisible();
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
  expect(await screen.findByRole('link', { name: '/receipts/r1' })).toBeVisible();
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
it('replaces the form with the receipt and never resubmits when starting over', async () => {
  await open();
  amount('30000');
  fireEvent.click(screen.getByText('Xác nhận'));
  const next = await screen.findByRole('link', { name: '/receipts/r1' });
  expect(next).toHaveAttribute('data-action', 'REPLACE');
  expect(next).toHaveAttribute('data-collect', 'true');
  fireEvent.click(next);
  expect(await screen.findByText('Chọn HK1')).toBeVisible();
  expect(post).toHaveBeenCalledOnce();
});
