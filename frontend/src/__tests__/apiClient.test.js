import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../services/apiClient';

const originalAdapter = apiClient.defaults.adapter;
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
});

function rejectWith(status) {
  return (config) => Promise.reject({ config, response: { status } });
}

function success(config) {
  return Promise.resolve({ config, status: 200, data: config.url });
}

describe('API routing', () => {
  it.each([
    ['text/html; charset=UTF-8', new Blob(['<html></html>'])],
    ['text/plain', '  <!DOCTYPE html><html lang="vi">'],
  ])('rejects a successful SPA response (%s) without attempting refresh', async (type, data) => {
    const adapter = vi.fn(async (config) => ({
      config, status: 200, data, headers: { 'content-type': type },
    }));
    apiClient.defaults.adapter = adapter;
    await expect(apiClient.get('/reports', { responseType: 'blob' })).rejects.toThrow('địa chỉ API');
    expect(adapter).toHaveBeenCalledOnce();
  });

  it('preserves genuine CSV downloads', async () => {
    const data = new Blob(['id,amount']);
    apiClient.defaults.adapter = async (config) => ({
      config, status: 200, data, headers: { 'content-type': 'text/csv' },
    });
    const report = await apiClient.get('/reports', { responseType: 'blob' });
    expect(report.data).toBe(data);
  });
});

describe('Cookie session recovery', () => {
  it('shares a refresh and replays each original request once', async () => {
    const adapter = vi.fn((config) =>
      config.url === '/auth/refresh' || config.retried
        ? success(config)
        : rejectWith(401)(config)
    );
    apiClient.defaults.adapter = adapter;
    const results = await Promise.all([apiClient.get('/users'), apiClient.get('/auth/me')]);
    expect(results.map((res) => res.data)).toEqual(['/users', '/auth/me']);
    expect(adapter).toHaveBeenCalledTimes(5);
    expect(adapter.mock.calls.filter(([c]) => c.url === '/auth/refresh')).toHaveLength(1);
  });

  it.each(['/auth/login', '/auth/logout', '/auth/refresh'])('never retries %s', async (url) => {
    const adapter = vi.fn(rejectWith(401));
    apiClient.defaults.adapter = adapter;
    await expect(apiClient.post(url)).rejects.toMatchObject({ response: { status: 401 } });
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it('stops when the replay is unauthorized', async () => {
    const adapter = vi.fn((config) =>
      config.url === '/auth/refresh' ? success(config) : rejectWith(401)(config)
    );
    apiClient.defaults.adapter = adapter;
    await expect(apiClient.get('/users')).rejects.toMatchObject({ response: { status: 401 } });
    expect(adapter).toHaveBeenCalledTimes(3);
  });

  it('preserves permission errors without refreshing', async () => {
    const adapter = vi.fn(rejectWith(403));
    apiClient.defaults.adapter = adapter;
    await expect(apiClient.get('/users')).rejects.toMatchObject({ response: { status: 403 } });
    expect(adapter).toHaveBeenCalledTimes(1);
  });
});
