import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach, it, expect, vi } from 'vitest';
import { Link, MemoryRouter, Routes, Route } from 'react-router-dom';
import { ReceiptPrintPage } from '../../pages/ReceiptPrintPage';
import { apiClient } from '../../services/apiClient';

const original = apiClient.defaults.adapter;
const payment = {
  id: 'r1',
  receiptCode: 'PT-TEST',
  household: { householdCode: 'HK1', apartment: { code: '101' } },
  invoice: { invoiceCode: 'HD1', billingPeriod: { name: 'Tháng 12' } },
  amount: 30000,
  method: 'CASH',
  payerName: 'An',
  collectedBy: { fullName: 'Bình' },
  status: 'COMPLETED',
};

afterEach(() => {
  cleanup();
  apiClient.defaults.adapter = original;
  vi.restoreAllMocks();
});

function openReceipt({ receipt = payment, entry = '/receipts/r1' } = {}) {
  const adapter = vi.fn(async (config) => ({ config, status: 200, data: { data: { receipt } } }));
  apiClient.defaults.adapter = adapter;
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/receipts/:id" element={<ReceiptPrintPage />} />
        <Route path="/payments/collect" element={<h1>Thu phí</h1>} />
        <Route path="/list" element={<Link to="/receipts/r1">Phiếu của HK1</Link>} />
      </Routes>
    </MemoryRouter>
  );
  return adapter;
}

it('prints a voided receipt with its status and reason', async () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  openReceipt({ receipt: { ...payment, status: 'VOIDED', voidReason: 'Sai hộ' } });
  expect(await screen.findByText('ĐÃ HỦY')).toBeVisible();
  expect(screen.getByText('Sai hộ')).toBeVisible();
  fireEvent.click(screen.getByText('In biên lai'));
  expect(print).toHaveBeenCalledOnce();
});

it('shows the period code and the home link on a direct visit', async () => {
  const invoice = { ...payment.invoice, billingPeriod: { name: '', code: '2026-12' } };
  openReceipt({ receipt: { ...payment, invoice } });
  expect(await screen.findByText('2026-12')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Về tổng quan' })).toHaveAttribute('href', '/');
  expect(screen.queryByRole('link', { name: 'Quay lại thu phí' })).toBeNull();
});

it('shows the saved amount and returns to collection without sending a payment', async () => {
  const requests = openReceipt({ entry: { pathname: '/receipts/r1', state: { fromCollection: true } } });
  expect(await screen.findByText('PT-TEST')).toBeVisible();
  expect(screen.getByText('30.000 đ')).toBeVisible();
  expect(screen.getByText('Tháng 12')).toBeVisible();
  const back = screen.getByRole('link', { name: 'Quay lại thu phí' });
  expect(back.closest('.print\\:hidden')).not.toBeNull();
  fireEvent.click(back);
  expect(screen.getByRole('heading', { name: 'Thu phí' })).toBeVisible();
  expect(requests).toHaveBeenCalledOnce();
  expect(requests).toHaveBeenCalledWith(expect.objectContaining({ method: 'get', url: '/payments/r1/receipt' }));
});

it('returns to the original list when a receipt is opened inside the app', async () => {
  const requests = openReceipt({ entry: '/list?householdId=h1' });
  fireEvent.click(screen.getByText('Phiếu của HK1'));
  fireEvent.click(await screen.findByRole('button', { name: 'Quay lại' }));
  expect(await screen.findByText('Phiếu của HK1')).toBeVisible();
  expect(requests).toHaveBeenCalledOnce();
  expect(requests.mock.calls[0][0].method).toBe('get');
});
