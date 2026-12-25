import axios from 'axios';

const rawApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').trim().replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: rawApiBaseUrl || '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Preserve the form's key on retries, including the replay after a cookie refresh.
apiClient.interceptors.request.use(
  (config) => {
    const key = config.headers.get('Idempotency-Key');
    if (typeof key !== 'string' || !key.trim()) {
      config.headers.set('Idempotency-Key', crypto.randomUUID(), true);
    }
    return config;
  },
  undefined,
  {
    runWhen: ({ method, url }) => method === 'post' && /^\/?payments\/?(?:[?#]|$)/.test(url),
  }
);

// A misplaced SPA fallback may return index.html with status 200 for an API call.
// Reject it before a mutation is marked complete or a report is downloaded.
apiClient.interceptors.response.use((response) => {
  const mime = response.headers?.['content-type'] ?? '';
  const html = typeof response.data === 'string' && /^\s*<(?:!doctype\s+html|html)\b/i.test(response.data);
  if (/^text\/html(?:\s*;|$)/i.test(mime) || html) {
    throw new Error('Máy chủ trả về trang web thay cho dữ liệu. Hãy kiểm tra địa chỉ API.');
  }
  return response;
});

// Refresh cookies rotate, so concurrent requests must share one refresh.
let refreshRequest;
const sessionEndpoints = ['/auth/login', '/auth/logout', '/auth/refresh'];

apiClient.interceptors.response.use(undefined, async (error) => {
  const { config, response } = error;
  if (!config || response?.status !== 401 || config.retried ||
      sessionEndpoints.includes(config.url)) {
    throw error;
  }

  config.retried = true;
  refreshRequest ??= apiClient.post('/auth/refresh', undefined, { timeout: 10000 }).finally(() => {
    refreshRequest = undefined;
  });
  await refreshRequest;
  return apiClient.request(config);
});
