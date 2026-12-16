const { AppError } = require('../../../middlewares/errorHandler');

/**
 * Context class trong Strategy Pattern điều phối việc tính phí dựa trên IFeeCalculationStrategy.
 * Hỗ trợ gán trực tiếp strategy (setStrategy) hoặc đăng ký theo FeeCalculationMethod (BY_AREA, VOLUNTARY...).
 */
class FeeCalculator {
  constructor(initialStrategy = null) {
    this.strategy = null;
    this.strategies = new Map();

    if (initialStrategy) {
      this.setStrategy(initialStrategy);
    }
  }

  _assertValidStrategy(strategy) {
    if (!strategy || typeof strategy.calculate !== 'function') {
      throw new AppError(
        500,
        'INVALID_FEE_STRATEGY',
        'Chiến lược tính phí không hợp lệ (thiếu phương thức calculate)'
      );
    }
  }

  setStrategy(strategy) {
    this._assertValidStrategy(strategy);
    this.strategy = strategy;
    return this;
  }

  registerStrategy(method, strategy) {
    if (!method || typeof method !== 'string') {
      throw new AppError(400, 'INVALID_FEE_METHOD', 'Phương thức tính phí không hợp lệ');
    }
    this._assertValidStrategy(strategy);
    this.strategies.set(method, strategy);
    return this;
  }

  getStrategy(method) {
    const strategy = this.strategies.get(method);
    if (!strategy) {
      throw new AppError(
        400,
        'UNSUPPORTED_FEE_METHOD',
        `Chưa hỗ trợ chiến lược tính phí cho phương thức '${method}'`
      );
    }
    return strategy;
  }

  calculate(context = {}) {
    if (!this.strategy) {
      throw new AppError(
        500,
        'FEE_STRATEGY_NOT_SET',
        'Chưa thiết lập chiến lược tính phí cho FeeCalculator'
      );
    }
    return this.strategy.calculate(context);
  }

  calculateByMethod(method, context = {}) {
    const strategy = this.getStrategy(method);
    return strategy.calculate(context);
  }
}

module.exports = { FeeCalculator };
