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

describe('v2 Audit Events (DomainEventBus + AuditLogObserver)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    DomainEventBus.getInstance().clearObservers();
  });

  afterEach(() => {
    DomainEventBus.getInstance().clearObservers();
  });

  test('registers frozen v2 domain events and AuditLogObserver supports all of them', () => {
    const observer = new AuditLogObserver();
    const v2Events = [
      'VEHICLE_REGISTERED',
      'VEHICLE_UNREGISTERED',
      'PARKING_FEE_CALCULATED',
      'UTILITY_IMPORT_COMMITTED',
    ];

    expect(Object.isFrozen(DOMAIN_EVENTS)).toBe(true);
    v2Events.forEach((eventName) => {
      expect(DOMAIN_EVENTS[eventName]).toBe(eventName);
      expect(observer.supports(DOMAIN_EVENTS[eventName])).toBe(true);
    });
  });

  test('publishes VEHICLE_REGISTERED and VEHICLE_UNREGISTERED to AuditLogObserver with actorId and detail', async () => {
    prisma.auditLog.create.mockResolvedValue({ id: 'audit-v2-1' });
    const bus = DomainEventBus.getInstance();
    bus.subscribe(new AuditLogObserver());

    await bus.publish(
      DOMAIN_EVENTS.VEHICLE_REGISTERED,
      'Vehicle',
      { licensePlate: '30A-999.88', vehicleType: 'CAR', householdId: 'hh-101' },
      { entityId: 'veh-101', actorUserId: 'staff-01' }
    );

    await bus.publish(
      DOMAIN_EVENTS.VEHICLE_UNREGISTERED,
      'Vehicle',
      { licensePlate: '30A-999.88', reason: 'Chủ hộ chuyển đi' },
      { entityId: 'veh-101', actorUserId: 'staff-01' }
    );

    expect(prisma.auditLog.create).toHaveBeenCalledTimes(2);
    expect(prisma.auditLog.create).toHaveBeenNthCalledWith(1, {
      data: {
        actorId: 'staff-01',
        action: 'VEHICLE_REGISTERED',
        entityType: 'Vehicle',
        entityId: 'veh-101',
        detail: { licensePlate: '30A-999.88', vehicleType: 'CAR', householdId: 'hh-101' },
      },
    });
    expect(prisma.auditLog.create).toHaveBeenNthCalledWith(2, {
      data: {
        actorId: 'staff-01',
        action: 'VEHICLE_UNREGISTERED',
        entityType: 'Vehicle',
        entityId: 'veh-101',
        detail: { licensePlate: '30A-999.88', reason: 'Chủ hộ chuyển đi' },
      },
    });
  });

  test('publishes PARKING_FEE_CALCULATED to AuditLogObserver for BillingPeriod entity', async () => {
    prisma.auditLog.create.mockResolvedValue({ id: 'audit-v2-2' });
    const bus = DomainEventBus.getInstance();
    bus.subscribe(new AuditLogObserver());

    await bus.publish(
      DOMAIN_EVENTS.PARKING_FEE_CALCULATED,
      'BillingPeriod',
      { periodCode: '2026-10', totalVehicles: 42, totalAmount: 65000000 },
      { entityId: 'period-2026-10', actorUserId: 'accountant-01' }
    );

    expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 'accountant-01',
        action: DOMAIN_EVENTS.PARKING_FEE_CALCULATED,
        entityType: 'BillingPeriod',
        entityId: 'period-2026-10',
        detail: { periodCode: '2026-10', totalVehicles: 42, totalAmount: 65000000 },
      },
    });
  });

  test('publishes UTILITY_IMPORT_COMMITTED to AuditLogObserver without legacy userId or details fields', async () => {
    prisma.auditLog.create.mockResolvedValue({ id: 'audit-v2-3' });
    const bus = DomainEventBus.getInstance();
    bus.subscribe(new AuditLogObserver());

    await bus.publish(
      DOMAIN_EVENTS.UTILITY_IMPORT_COMMITTED,
      'UtilityBill',
      { periodCode: '2026-10', utilityType: 'ELECTRICITY', committedRows: 120 },
      { entityId: 'batch-2026-10-elec', actorUserId: 'accountant-02' }
    );

    expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
    const callArg = prisma.auditLog.create.mock.calls[0][0];
    expect(callArg).toEqual({
      data: {
        actorId: 'accountant-02',
        action: DOMAIN_EVENTS.UTILITY_IMPORT_COMMITTED,
        entityType: 'UtilityBill',
        entityId: 'batch-2026-10-elec',
        detail: { periodCode: '2026-10', utilityType: 'ELECTRICITY', committedRows: 120 },
      },
    });
    expect(callArg.data).not.toHaveProperty('userId');
    expect(callArg.data).not.toHaveProperty('details');
  });
});
