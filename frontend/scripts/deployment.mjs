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
