jest.mock('../../../src/lib/prisma', () => ({
  prisma: {
    auditLog: {
      create: jest.fn(),
    },
  },
}));

const { prisma } = require('../../../src/lib/prisma');
const { DomainEventBus } = require('../../../src/events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');
const { AuditLogObserver } = require('../../../src/events/observers/AuditLogObserver');

describe('AuditLogObserver', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    DomainEventBus.getInstance().clearObservers();
  });

  afterEach(() => {
    DomainEventBus.getInstance().clearObservers();
  });

  test('supports() returns true for all standardized DOMAIN_EVENTS and arbitrary event types', () => {
    const observer = new AuditLogObserver();

    Object.values(DOMAIN_EVENTS).forEach((eventType) => {
      expect(observer.supports(eventType)).toBe(true);
    });
    expect(observer.supports('CUSTOM_EVENT')).toBe(true);
  });

  test('handle() persists audit log using 15-table Prisma fields actorId and detail', async () => {
    prisma.auditLog.create.mockResolvedValue({ id: 'audit-1' });
    const observer = new AuditLogObserver();

    await observer.handle({
      type: DOMAIN_EVENTS.ACCOUNT_STATUS_CHANGED,
      entityType: 'User',
      entityId: 'user-123',
      actorUserId: 'admin-456',
      payload: { previousStatus: 'ACTIVE', newStatus: 'DISABLED' },
    });

    expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
    const callArg = prisma.auditLog.create.mock.calls[0][0];
    expect(callArg).toEqual({
      data: {
        actorId: 'admin-456',
        action: DOMAIN_EVENTS.ACCOUNT_STATUS_CHANGED,
        entityType: 'User',
        entityId: 'user-123',
        detail: { previousStatus: 'ACTIVE', newStatus: 'DISABLED' },
      },
    });
    expect(callArg.data).not.toHaveProperty('userId');
    expect(callArg.data).not.toHaveProperty('details');
  });

  test('handle() defaults omitted optional fields (actorUserId, entityId, payload) to null', async () => {
    prisma.auditLog.create.mockResolvedValue({ id: 'audit-2' });
    const observer = new AuditLogObserver();

    await observer.handle({
      type: DOMAIN_EVENTS.BILLING_PERIOD_PUBLISHED,
      entityType: 'BillingPeriod',
    });

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: null,
        action: DOMAIN_EVENTS.BILLING_PERIOD_PUBLISHED,
        entityType: 'BillingPeriod',
        entityId: null,
        detail: null,
      },
    });
  });

  test('integrates with DomainEventBus.publish() for FEE_PRICE_UPDATED and writes AuditLog', async () => {
    prisma.auditLog.create.mockResolvedValue({ id: 'audit-3' });
    const bus = DomainEventBus.getInstance();
    bus.subscribe(new AuditLogObserver());

    await bus.publish(
      DOMAIN_EVENTS.FEE_PRICE_UPDATED,
      'FeeType',
      { code: 'SERVICE_FEE', oldPrice: 6000, newPrice: 7000 },
      { entityId: 12, actorUserId: 'accountant-999' }
    );

    expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 'accountant-999',
        action: DOMAIN_EVENTS.FEE_PRICE_UPDATED,
        entityType: 'FeeType',
        entityId: '12',
        detail: { code: 'SERVICE_FEE', oldPrice: 6000, newPrice: 7000 },
      },
    });
  });
});
