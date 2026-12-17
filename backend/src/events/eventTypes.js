/**
 * Danh mục hằng số Domain Events dùng chung cho toàn bộ Backend (TV1, TV2, TV3).
 * Dùng để phát sự kiện qua DomainEventBus và ghi nhật ký AuditLog nhất quán.
 */
const DOMAIN_EVENTS = Object.freeze({
  // Nhóm Tài khoản & Bảo mật (TV1)
  ACCOUNT_CREATED: 'ACCOUNT_CREATED',
  ACCOUNT_ROLE_UPDATED: 'ACCOUNT_ROLE_UPDATED',
  ACCOUNT_STATUS_CHANGED: 'ACCOUNT_STATUS_CHANGED',
  PASSWORD_CHANGED: 'PASSWORD_CHANGED',

  // Nhóm Cư dân & Hộ khẩu (TV2)
  RESIDENCY_CHANGED: 'RESIDENCY_CHANGED',
  HOUSEHOLD_SPLIT: 'HOUSEHOLD_SPLIT',

  // Nhóm Tài chính & Thu phí (TV3)
  FEE_PRICE_UPDATED: 'FEE_PRICE_UPDATED',
  BILLING_PERIOD_PUBLISHED: 'BILLING_PERIOD_PUBLISHED',
  PAYMENT_RECORDED: 'PAYMENT_RECORDED',
  PAYMENT_VOIDED: 'PAYMENT_VOIDED',
});

module.exports = { DOMAIN_EVENTS };
