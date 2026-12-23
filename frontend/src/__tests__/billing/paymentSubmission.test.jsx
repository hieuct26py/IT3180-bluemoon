import { StrictMode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePaymentSubmission } from '../../hooks/usePaymentSubmission';
import { apiClient } from '../../services/apiClient';

const originalAdapter = apiClient.defaults.adapter;
const payload = { invoiceId: 'invoice-1', amount: 150000 };
const uuidV4 = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
const keyOf = (config) => config.headers.get('Idempotency-Key');
const success = async (config) => ({ config, status: 200, data: { data: { id: 'p1' } } });

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
});

function openForm() {
  return renderHook(usePaymentSubmission, { wrapper: StrictMode });
}

describe('Payment request headers', () => {
  it('assigns a UUID to each independent POST and preserves an explicit key', async () => {
    apiClient.defaults.adapter = success;
    const first = await apiClient.post('/payments', payload);
    const second = await apiClient.post('/payments/?source=form', payload);
    const replay = await apiClient.post('/payments', payload, {
      headers: { 'idempotency-key': keyOf(first.config) },
    });
    expect(keyOf(first.config)).toMatch(uuidV4);
    expect(keyOf(second.config)).toMatch(uuidV4);
    expect(keyOf(second.config)).not.toBe(keyOf(first.config));
    expect(keyOf(replay.config)).toBe(keyOf(first.config));
  });

  it('replaces a blank key instead of sending an unprotected request', async () => {
    apiClient.defaults.adapter = success;
    const { config } = await apiClient.post('/payments', payload, {
      headers: { 'Idempotency-Key': '   ' },
    });
    expect(keyOf(config)).toMatch(uuidV4);
  });

  it.each([
    ['get', '/payments'],
    ['post', '/payments/p1/void'],
    ['post', '/payments-history'],
    ['post', '/auth/refresh'],
  ])('does not attach a payment key to %s %s', async (method, url) => {
    apiClient.defaults.adapter = success;
    const { config } = await apiClient.request({ method, url });
    expect(keyOf(config)).toBeUndefined();
  });

  it('replays the same key and body after refreshing the cookie', async () => {
    const adapter = vi.fn(async (config) => {
      if (config.url === '/payments' && !config.retried) {
        throw { config, response: { status: 401 } };
      }
      return success(config);
    });
    apiClient.defaults.adapter = adapter;
    await apiClient.post('/payments', payload);
    const calls = adapter.mock.calls.map(([config]) => config);
    expect(calls.map((config) => config.url)).toEqual(['/payments', '/auth/refresh', '/payments']);
    const [original, refresh, replay] = calls;
    expect(keyOf(original)).toBeTruthy();
    expect(keyOf(refresh)).toBeUndefined();
    expect(keyOf(replay)).toBe(keyOf(original));
    expect(replay.data).toBe(original.data);
  });
});

describe('One collection form per payment', () => {
  it('does not confirm a payment on HTML and reuses the key if retried', async () => {
    const adapter = vi.fn(success).mockResolvedValueOnce({
      status: 200, data: '<html>BlueMoon</html>', headers: { 'content-type': 'text/html' },
    });
    apiClient.defaults.adapter = adapter;
    const { result } = openForm();
    await act(async () => {
      await expect(result.current.submitPayment(payload)).rejects.toThrow('địa chỉ API');
    });
    expect(result.current.status).toBe('error');
    await act(async () => { await result.current.submitPayment(payload); });
    expect(result.current.status).toBe('success');
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(keyOf(adapter.mock.calls[0][0])).toBe(keyOf(adapter.mock.calls[1][0]));
  });

  it('shares one request for double clicks and retains the completed result', async () => {
    const adapter = vi.fn(success);
    apiClient.defaults.adapter = adapter;
    const { result } = openForm();
    await act(async () => {
      const first = result.current.submitPayment(payload);
      const second = result.current.submitPayment({ ...payload });
      expect(first).toBe(second);
      await expect(first).resolves.toMatchObject({ data: { id: 'p1' } });
    });
    expect(result.current.status).toBe('success');
    await result.current.submitPayment(payload);
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it('keeps the key on explicit retry after a lost response, even across renders', async () => {
    // Simulate a server that committed the payment before the connection dropped.
    const receipts = new Map();
    const adapter = vi.fn(async (config) => {
      const key = keyOf(config);
      if (!receipts.has(key)) {
        receipts.set(key, { id: receipts.size + 1 });
        throw new Error('Network Error');
      }
      return { config, status: 200, data: { data: receipts.get(key) } };
    });
    apiClient.defaults.adapter = adapter;
    const { result, rerender } = openForm();
    await act(async () => {
      await expect(result.current.submitPayment(payload)).rejects.toThrow('Network Error');
    });
    expect(result.current.status).toBe('error');
    expect(adapter).toHaveBeenCalledTimes(1);
    rerender();
    await act(async () => {
      await expect(result.current.submitPayment({ ...payload })).resolves.toMatchObject({
        data: { id: 1 },
      });
    });
    expect(receipts.size).toBe(1);
    expect(adapter).toHaveBeenCalledTimes(2);
    const [[first], [retry]] = adapter.mock.calls;
    expect(keyOf(first)).toBeTruthy();
    expect(keyOf(retry)).toBe(keyOf(first));
    expect(JSON.parse(retry.data)).toEqual(payload);
    expect(result.current.status).toBe('success');
  });

  it('rejects a different amount under the same key without sending it', async () => {
    const adapter = vi.fn(success).mockRejectedValueOnce(new Error('timeout'));
    apiClient.defaults.adapter = adapter;
    const { result } = openForm();
    await act(async () => {
      await expect(result.current.submitPayment(payload)).rejects.toThrow('timeout');
      await expect(result.current.submitPayment({ ...payload, amount: 1 })).rejects.toThrow(
        'Thông tin thu đã thay đổi'
      );
    });
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it('exposes a 409 conflict without automatically creating another payment', async () => {
    const conflict = { response: { status: 409 } };
    const adapter = vi.fn().mockRejectedValue(conflict);
    apiClient.defaults.adapter = adapter;
    const { result } = openForm();
    await act(async () => {
      await expect(result.current.submitPayment(payload)).rejects.toBe(conflict);
    });
    expect(result.current.status).toBe('error');
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it('uses a fresh key for another form even if the payment details match', async () => {
    const adapter = vi.fn(success);
    apiClient.defaults.adapter = adapter;
    const first = openForm();
    const second = openForm();
    await act(async () => {
      await first.result.current.submitPayment(payload);
      await second.result.current.submitPayment(payload);
    });
    expect(adapter).toHaveBeenCalledTimes(2);
    const [[a], [b]] = adapter.mock.calls;
    expect(keyOf(a)).not.toBe(keyOf(b));
  });
});
