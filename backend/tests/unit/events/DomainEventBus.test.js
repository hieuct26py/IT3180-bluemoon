const { DomainEventBus } = require('../../../src/events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');

describe('DomainEventBus', () => {
  beforeEach(() => {
    DomainEventBus.getInstance().clearObservers();
  });

  afterEach(() => {
    DomainEventBus.getInstance().clearObservers();
  });

  test('returns the same singleton instance across getInstance() calls', () => {
    const first = DomainEventBus.getInstance();
    const second = DomainEventBus.getInstance();

    expect(first).toBe(second);
    expect(first).toBeInstanceOf(DomainEventBus);
  });

  test('prevents duplicate registration of same class or instance while allowing distinct plain objects', () => {
    const bus = DomainEventBus.getInstance();

    class SampleObserver {
      supports() {
        return true;
      }
      async handle() {}
    }

    const firstClassObs = new SampleObserver();
    const secondClassObs = new SampleObserver();
    const plainObsA = { supports: jest.fn(() => true), handle: jest.fn() };
    const plainObsB = { supports: jest.fn(() => true), handle: jest.fn() };

    expect(bus.subscribe(firstClassObs)).toBe(true);
    expect(bus.subscribe(firstClassObs)).toBe(false);
    expect(bus.subscribe(secondClassObs)).toBe(false);
    expect(bus.subscribe(plainObsA)).toBe(true);
    expect(bus.subscribe(plainObsA)).toBe(false);
    expect(bus.subscribe(plainObsB)).toBe(true);

    expect(bus.getObservers()).toHaveLength(3);
  });

  test('publishes normalized event payload only to observers supporting the event type', async () => {
    const bus = DomainEventBus.getInstance();
    const matchingObs = {
      supports: jest.fn((type) => type === DOMAIN_EVENTS.ACCOUNT_CREATED),
      handle: jest.fn().mockResolvedValue(undefined),
    };
    const nonMatchingObs = {
      supports: jest.fn(() => false),
      handle: jest.fn().mockResolvedValue(undefined),
    };

    bus.subscribe(matchingObs);
    bus.subscribe(nonMatchingObs);

    const emitted = await bus.publish(
      DOMAIN_EVENTS.ACCOUNT_CREATED,
      'User',
      { username: 'staff01' },
      { entityId: 'user-uuid-1', actorUserId: 'admin-uuid-1' }
    );

    expect(matchingObs.supports).toHaveBeenCalledWith(DOMAIN_EVENTS.ACCOUNT_CREATED);
    expect(matchingObs.handle).toHaveBeenCalledTimes(1);
    expect(matchingObs.handle).toHaveBeenCalledWith(
      expect.objectContaining({
        type: DOMAIN_EVENTS.ACCOUNT_CREATED,
        entityType: 'User',
        entityId: 'user-uuid-1',
        actorUserId: 'admin-uuid-1',
        payload: { username: 'staff01' },
        timestamp: expect.any(Date),
      })
    );
    expect(emitted.type).toBe(DOMAIN_EVENTS.ACCOUNT_CREATED);
    expect(nonMatchingObs.handle).not.toHaveBeenCalled();
  });

  test('clearObservers() removes all subscribed observers', async () => {
    const bus = DomainEventBus.getInstance();
    const obs = {
      supports: jest.fn(() => true),
      handle: jest.fn().mockResolvedValue(undefined),
    };

    bus.subscribe(obs);
    expect(bus.getObservers()).toHaveLength(1);

    bus.clearObservers();
    expect(bus.getObservers()).toHaveLength(0);

    await bus.publish(DOMAIN_EVENTS.PASSWORD_CHANGED, 'User', { changed: true });
    expect(obs.handle).not.toHaveBeenCalled();
  });

  test('throws TypeError for invalid observers and propagates async errors from handle()', async () => {
    const bus = DomainEventBus.getInstance();

    expect(() => bus.subscribe(null)).toThrow(TypeError);
    expect(() => bus.subscribe({ supports: () => true })).toThrow(TypeError);

    const failingObserver = {
      supports: jest.fn(() => true),
      handle: jest.fn().mockRejectedValue(new Error('DB write failed')),
    };
    bus.subscribe(failingObserver);

    await expect(
      bus.publish(DOMAIN_EVENTS.PAYMENT_VOIDED, 'Payment', { reason: 'Nhập sai số tiền' })
    ).rejects.toThrow('DB write failed');
  });
});
