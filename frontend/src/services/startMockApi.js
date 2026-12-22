// Optional development setup supplied alongside TV6's handlers.
// Install MSW v2 and run "npx msw init public" before VITE_USE_MOCK=true.
import { setupWorker } from 'msw/browser';
import { http, HttpResponse } from 'msw';
import { handlers } from '../mocks/handlers';

export async function startMockApi() {
  const apiUrl = new URL(import.meta.env.VITE_API_BASE_URL || '/api', window.location.origin);
  if (apiUrl.pathname.replace(/\/$/, '') !== '/api') {
    throw new Error('Expected /api for mock handlers');
  }
  // Never let a missing mock submit a transaction to the real API.
  const worker = setupWorker(
    ...handlers,
    http.all('*/api/*', () => HttpResponse.json({
      success: false,
      data: null,
      error: { code: 'MOCK_UNAVAILABLE', message: 'Chưa có dữ liệu mẫu cho chức năng này.' },
    }, { status: 501 }))
  );
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
}
