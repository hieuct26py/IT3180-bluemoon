/**
 * Mock API theo docs/api/openapi.yaml, cần cài `msw` (v2).
 *
 * Trình duyệt: setupWorker(...handlers) từ 'msw/browser', bật khi VITE_USE_MOCK=true.
 * Vitest:      setupServer(...handlers) từ 'msw/node', gọi resetMockState() trong afterEach.
 *
 * Tài khoản thử: admin, accountant, staff (mật khẩu BlueMoon@2026).
 * Tài khoản bị khóa: staff.disabled.
 */
import { auditLogHandlers } from './handlers/auditLogs';
import { authHandlers } from './handlers/auth';
import { userHandlers } from './handlers/users';

export { resetMockState } from './state';

export const handlers = [...authHandlers, ...userHandlers, ...auditLogHandlers];
