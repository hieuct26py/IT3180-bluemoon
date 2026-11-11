/**
 * Singleton + Observer Subject for domain events.
 */
class DomainEventBus {
  static instance = null;

  constructor() {
    this.observers = [];
  }

  static getInstance() {
    if (!DomainEventBus.instance) {
      DomainEventBus.instance = new DomainEventBus();
    }
    return DomainEventBus.instance;
  }

  subscribe(observer) {
    this.observers.push(observer);
  }

  async publish(type, entityType, payload, options = {}) {
    const event = {
      type,
      entityType,
      entityId: options.entityId,
      actorUserId: options.actorUserId,
      payload,
      timestamp: new Date(),
    };

    const matching = this.observers.filter((obs) => obs.supports(type));
    await Promise.all(matching.map((obs) => obs.handle(event)));
  }
}

module.exports = { DomainEventBus };
