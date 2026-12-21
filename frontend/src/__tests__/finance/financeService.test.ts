import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../services/apiClient';
import { financeService } from '../../services/financeService';

const adapter = apiClient.defaults.adapter;
afterEach(() => {
  apiClient.defaults.adapter = adapter;
});

function respond(data: unknown, totalPages = 1) {
  const handler = vi.fn(async (config) => ({
    config,
    status: 200,
    statusText: 'OK',
    headers: {},
    data: { success: true, data, meta: { totalPages } },
  }));
  apiClient.defaults.adapter = handler;
  return handler;
}

describe('finance API', () => {
  it('preserves false and drops empty filters on paged reads', async () => {
    const get = respond([{ id: 'fee' }], 2);
    const controller = new AbortController();
    const result = await financeService.fees(
      { isActive: false, category: '', page: 2 },
      controller.signal
    );
    expect(get.mock.calls[0][0]).toMatchObject({
      method: 'get',
      url: '/fee-types',
      signal: controller.signal,
    });
    expect(get.mock.calls[0][0].params).toEqual({ isActive: false, page: 2 });
    expect(result.totalPages).toBe(2);
  });

  it('finds a period beyond page one for a deep link', async () => {
    const get = respond([{ id: 'other' }], 2);
    get.mockImplementationOnce(async (config) => ({
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: { success: true, data: [{ id: 'first' }], meta: { totalPages: 2 } },
    }));
    expect(await financeService.period('other')).toEqual({ id: 'other' });
    expect(get.mock.calls.map(([config]) => config.params.page)).toEqual([1, 2]);
  });

  it('reports a missing period instead of selecting the first one', async () => {
    respond([{ id: 'p1' }]);
    await expect(financeService.period('p2')).rejects.toThrow('Không tìm thấy kỳ thu');
  });

  it.each([
    { data: [{ id: 'p1' }] },
    { data: { household: { id: 'h1' }, payments: [{ id: 'p1' }] } },
  ])('reads household history in either supported envelope', async ({ data }) => {
    const get = respond(data, 3);
    expect(await financeService.history('h1', { status: 'VOIDED' })).toMatchObject({
      rows: [{ id: 'p1' }],
      totalPages: 3,
    });
    expect(get.mock.calls[0][0].url).toBe('/households/h1/payment-history');
  });

  it('does not show an invalid history response as an empty account', async () => {
    respond({ household: {} });
    await expect(financeService.history('h1', {})).rejects.toThrow('không đúng định dạng');
  });

  it('uses the invoice snapshot returned by the detail endpoint', async () => {
    const invoice = { id: 'f1', items: [{ unitPrice: 7000 }] };
    const get = respond({ invoice });
    expect(await financeService.invoice('f1')).toEqual(invoice);
    expect(get.mock.calls[0][0].url).toBe('/invoices/f1');
  });

  it('distinguishes an unavailable total from an empty campaign list', async () => {
    respond({});
    await expect(financeService.campaignStats()).rejects.toThrow('không đúng định dạng');
    respond({ campaigns: [] });
    expect(await financeService.campaignStats()).toEqual([]);
  });

  it('passes the skip-existing option only on explicit generation', async () => {
    const post = respond({ generatedCount: 4 });
    expect(await financeService.generate('p1', true)).toBe(4);
    expect(post.mock.calls[0][0]).toMatchObject({
      method: 'post',
      url: '/billing-periods/p1/generate',
      data: JSON.stringify({ skipExisting: true }),
    });
  });

  it('retains receipt status and void reason without replaying a collection', async () => {
    const receipt = { id: 'r1', status: 'VOIDED', voidReason: 'Nhầm hộ' };
    const api = respond({ receipt });
    await financeService.voidPayment('r1', ' Nhầm hộ ');
    expect(api.mock.calls[0][0]).toMatchObject({
      method: 'post',
      url: '/payments/r1/void',
      data: JSON.stringify({ voidReason: 'Nhầm hộ' }),
    });
    expect(api.mock.calls[0][0].headers.has('Idempotency-Key')).toBe(false);
    expect(await financeService.receipt('r1')).toEqual(receipt);
    expect(api.mock.calls[1][0].url).toBe('/payments/r1/receipt');
  });
});
