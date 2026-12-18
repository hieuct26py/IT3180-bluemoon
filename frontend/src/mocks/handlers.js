/**
 * Mock API theo docs/api/openapi.yaml, cần cài `msw` (v2).
 *
 * Trình duyệt: setupWorker(...handlers) từ 'msw/browser', bật khi VITE_USE_MOCK=true.
 * Vitest:      setupServer(...handlers) từ 'msw/node', gọi resetMockState() trong afterEach.
 *
 * Tài khoản thử: admin, accountant, staff (mật khẩu BlueMoon@2026).
 * Tài khoản bị khóa: staff.disabled.
 */
import { apartmentHandlers } from './handlers/apartments';
import { auditLogHandlers } from './handlers/auditLogs';
import { authHandlers } from './handlers/auth';
import { householdHandlers } from './handlers/households';
import { residentHandlers } from './handlers/residents';
import { temporaryResidenceHandlers } from './handlers/temporaryResidences';
import { userHandlers } from './handlers/users';

export { resetMockState } from './state';

export const handlers = [
  ...authHandlers,
  ...userHandlers,
  ...auditLogHandlers,
  ...apartmentHandlers,
  ...householdHandlers,
  ...residentHandlers,
  ...temporaryResidenceHandlers,
];
