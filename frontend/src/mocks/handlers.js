/**
 * Mock API theo docs/api/openapi.yaml, cần cài `msw` (v2).
 *
 * Trình duyệt: setupWorker(...handlers) từ 'msw/browser', bật khi VITE_USE_MOCK=true.
 * Vitest:      setupServer(...handlers) từ 'msw/node', gọi resetMockState() trong afterEach.
 *
 * Tài khoản thử: admin, accountant, staff (mật khẩu BlueMoon@2026).
 * Tài khoản bị khóa: staff.disabled.
 * Thu phí: POST /payments cần header Idempotency-Key. Xuất báo cáo luôn trả file CSV.
 */
import { apartmentHandlers } from './handlers/apartments';
import { auditLogHandlers } from './handlers/auditLogs';
import { authHandlers } from './handlers/auth';
import { billingHandlers } from './handlers/billing';
import { feeTypeHandlers } from './handlers/feeTypes';
import { householdHandlers } from './handlers/households';
import { paymentHandlers } from './handlers/payments';
import { residentHandlers } from './handlers/residents';
import { statsHandlers } from './handlers/stats';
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
  ...feeTypeHandlers,
  ...billingHandlers,
  ...paymentHandlers,
  ...statsHandlers,
];
