import usersSeed from './data/users.json';
import auditLogsSeed from './data/auditLogs.json';
import apartmentsSeed from './data/apartments.json';
import householdsSeed from './data/households.json';
import residentsSeed from './data/residents.json';
import residentHistoriesSeed from './data/residentHistories.json';
import temporaryResidencesSeed from './data/temporaryResidences.json';
import feeTypesSeed from './data/feeTypes.json';
import billingPeriodsSeed from './data/billingPeriods.json';
import invoicesSeed from './data/invoices.json';
import paymentsSeed from './data/payments.json';
import { fail } from './utils';

const MOCK_PASSWORD = 'BlueMoon@2026';
const SESSION_KEY = 'bluemoon.mock.userId';

/** Dữ liệu giả trong bộ nhớ, trở về ban đầu khi tải lại trang. */
export const db = {
  users: [],
  passwords: new Map(),
  auditLogs: [],
  apartments: [],
  households: [],
  residents: [],
  residentHistories: [],
  temporaryResidences: [],
  feeTypes: [],
  billingPeriods: [],
  invoices: [],
  payments: [],
};

function loadSeed() {
  db.users = structuredClone(usersSeed);
  db.auditLogs = structuredClone(auditLogsSeed);
  db.apartments = structuredClone(apartmentsSeed);
  db.households = structuredClone(householdsSeed);
  db.residents = structuredClone(residentsSeed);
  db.residentHistories = structuredClone(residentHistoriesSeed);
  db.temporaryResidences = structuredClone(temporaryResidencesSeed);
  db.feeTypes = structuredClone(feeTypesSeed);
  db.billingPeriods = structuredClone(billingPeriodsSeed);
  db.invoices = structuredClone(invoicesSeed);
  db.payments = structuredClone(paymentsSeed);
  db.passwords = new Map(db.users.map((user) => [user.id, MOCK_PASSWORD]));
}

// Phiên lưu ở sessionStorage để F5 không bị đăng xuất, giống cookie thật.
export const startSession = (userId) => sessionStorage.setItem(SESSION_KEY, userId);
export const endSession = () => sessionStorage.removeItem(SESSION_KEY);

/** Đưa dữ liệu và phiên về ban đầu. Gọi trong afterEach khi viết Vitest. */
export function resetMockState() {
  loadSeed();
  endSession();
}

/** Trả về { user } nếu hợp lệ, ngược lại { error } là response 401/403. */
export function authorize(...roles) {
  const userId = sessionStorage.getItem(SESSION_KEY);
  if (!userId) return { error: fail(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục') };

  const user = db.users.find((item) => item.id === userId);
  if (!user) {
    return { error: fail(401, 'INVALID_TOKEN', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn') };
  }
  if (user.status !== 'ACTIVE') {
    return { error: fail(401, 'ACCOUNT_DISABLED', 'Tài khoản đã bị khóa') };
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    return { error: fail(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này') };
  }
  return { user };
}

export function addAuditLog(actor, action, entityType, entityId, detail = null) {
  db.auditLogs.push({
    id: crypto.randomUUID(),
    action,
    entityType,
    entityId,
    detail,
    actor: { id: actor.id, username: actor.username, fullName: actor.fullName },
    createdAt: new Date().toISOString(),
  });
}

loadSeed();
