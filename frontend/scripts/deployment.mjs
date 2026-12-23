// The hosted SPA and the Express API have separate origins. Never let a
// missing production URL silently fall back to the development proxy.
export function deploymentApi({ VITE_API_BASE_URL: raw, VITE_USE_MOCK: mock }) {
  if (mock && mock !== 'false') {
    throw new Error('Đặt VITE_USE_MOCK=false khi triển khai.');
  }
  const message = 'VITE_API_BASE_URL phải là địa chỉ HTTPS của máy chủ BlueMoon, kết thúc bằng /api.';
  let api;
  try {
    api = new URL(raw);
  } catch {
    throw new Error(message);
  }
  if (
    !raw.startsWith('https://') || api.username || api.password ||
    !/^\/api\/?$/.test(api.pathname) || /[?#\s\\]/.test(raw) ||
    /^(?:localhost|127\..*|0\.0\.0\.0|\[::1\])$/i.test(api.hostname)
  ) {
    throw new Error(message);
  }
  return api.origin + '/api';
}

// Read-only checks. No account, cookies or payment data are sent.
export async function checkPreview(frontend, env, request = fetch) {
  const api = deploymentApi(env);
  const site = new URL(frontend);
  if (site.protocol !== 'https:' || site.origin + '/' !== site.href) {
    throw new Error('Cần địa chỉ gốc HTTPS của giao diện.');
  }
  const read = (url, headers = {}) =>
    request(url, { headers, redirect: 'error', signal: AbortSignal.timeout(30000) });

  const page = await read(site.origin + '/fee-types/history');
  if (!page.ok || !page.headers.get('content-type')?.includes('text/html')) {
    throw new Error('Không mở được đường dẫn con trên bản xem trước.');
  }
  const html = await page.text();
  if (!html.includes('id="root"') || !html.includes('BlueMoon')) {
    throw new Error('Đường dẫn con chưa trả về giao diện BlueMoon.');
  }

  const health = await read(api + '/health', { Origin: site.origin });
  if (!health.ok || !health.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Không nhận được JSON hợp lệ từ /api/health.');
  }
  const { success, data } = await health.json();
  if (!success || data?.service !== 'bluemoon-backend' || data.status !== 'ok' || data.database !== 'up') {
    throw new Error('Máy chủ BlueMoon hoặc cơ sở dữ liệu chưa sẵn sàng.');
  }
  if (health.headers.get('access-control-allow-origin') !== site.origin ||
      health.headers.get('access-control-allow-credentials') !== 'true') {
    throw new Error('Kiểm tra cấu hình CORS cho địa chỉ giao diện và cookie.');
  }
}
