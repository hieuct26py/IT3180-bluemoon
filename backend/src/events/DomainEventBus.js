/**
 * Singleton + Observer Subject cho các Domain Events trong hệ thống BlueMoon.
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

  /**
   * Đăng ký observer mới, tự động bỏ qua nếu trùng instance hoặc trùng class đã đăng ký.
   * Các plain object độc lập ({ supports, handle }) vẫn được đăng ký bình thường.
   */
  subscribe(observer) {
    if (
      !observer ||
      typeof observer !== 'object' ||
      typeof observer.supports !== 'function' ||
      typeof observer.handle !== 'function'
    ) {
      throw new TypeError('Observer phải định nghĩa hai phương thức supports() và handle()');
    }

    const isDuplicate = this.observers.some(
      (existing) =>
        existing === observer ||
        (observer.constructor &&
          observer.constructor !== Object &&
          existing.constructor === observer.constructor)
    );

    if (isDuplicate) {
      return false;
    }

    this.observers.push(observer);
    return true;
  }

  /**
   * Trả về bản sao danh sách observer hiện tại.
   */
  getObservers() {
    return [...this.observers];
  }

  /**
   * Xóa toàn bộ observer đang đăng ký (chủ yếu dùng để cô lập Unit Test).
   */
  clearObservers() {
    this.observers = [];
  }

  /**
   * Phát sự kiện tới tất cả observer hỗ trợ loại sự kiện tương ứng.
   */
  async publish(type, entityType, payload, options = {}) {
    const event = {
      type,
      entityType,
      entityId: options.entityId ?? null,
      actorUserId: options.actorUserId ?? null,
      payload: payload ?? null,
      timestamp: new Date(),
    };

    const matching = this.observers.filter((obs) => obs.supports(type));
    await Promise.all(matching.map((obs) => obs.handle(event)));
    return event;
  }
}

module.exports = { DomainEventBus };
