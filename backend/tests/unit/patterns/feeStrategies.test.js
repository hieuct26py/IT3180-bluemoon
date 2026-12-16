const {
  IFeeCalculationStrategy,
  FeeCalculator,
  AreaBasedFeeStrategy,
  VoluntaryFeeStrategy,
  SERVICE_FEE_MIN_PRICE,
  SERVICE_FEE_MAX_PRICE,
  MANAGEMENT_FEE_MIN_PRICE,
  createDefaultFeeCalculator,
} = require('../../../src/patterns/strategies/fee');
const { AppError } = require('../../../src/middlewares/errorHandler');

describe('IFeeCalculationStrategy', () => {
  test('throws error when calculate() or getMethod() is called directly on base class', () => {
    const base = new IFeeCalculationStrategy();
    expect(() => base.calculate({})).toThrow(
      'IFeeCalculationStrategy.calculate() must be implemented by subclass'
    );
    expect(() => base.getMethod()).toThrow(
      'IFeeCalculationStrategy.getMethod() must be implemented by subclass'
    );
  });
});

describe('AreaBasedFeeStrategy', () => {
  const strategy = new AreaBasedFeeStrategy();

  test('returns BY_AREA method identifier', () => {
    expect(strategy.getMethod()).toBe('BY_AREA');
  });

  test('supports both areaSqm and apartmentAreaM2 and rounds to integer VND', () => {
    expect(strategy.calculate({ areaSqm: 75.5, unitPrice: 5000 })).toBe(377500);
    expect(strategy.calculate({ apartmentAreaM2: 75.33, unitPrice: 7000 })).toBe(527310);
    expect(strategy.calculate({ areaSqm: 0, unitPrice: 7000 })).toBe(0);
    expect(strategy.calculate({ areaSqm: 80, unitPrice: 0 })).toBe(0);
  });

  test('throws AppError for invalid, negative, or non-finite area and unitPrice', () => {
    expect(() => strategy.calculate({ areaSqm: -10, unitPrice: 7000 })).toThrow(AppError);
    expect(() => strategy.calculate({ areaSqm: Number.NaN, unitPrice: 7000 })).toThrow(AppError);
    expect(() => strategy.calculate({ areaSqm: 70, unitPrice: -1 })).toThrow(AppError);
    expect(() => strategy.calculate({ areaSqm: '70', unitPrice: 7000 })).toThrow(AppError);
  });

  test('validates SERVICE_FEE (2,500 - 16,500) and MANAGEMENT_FEE (>= 7,000) price ranges', () => {
    expect(
      strategy.calculate({
        areaSqm: 100,
        unitPrice: SERVICE_FEE_MIN_PRICE,
        feeCode: 'SERVICE_FEE',
        validateRange: true,
      })
    ).toBe(250000);

    expect(
      strategy.calculate({
        areaSqm: 100,
        unitPrice: SERVICE_FEE_MAX_PRICE,
        feeCode: 'SERVICE_FEE',
        validateRange: true,
      })
    ).toBe(1650000);

    expect(() =>
      strategy.calculate({
        areaSqm: 100,
        unitPrice: 2499,
        feeCode: 'SERVICE_FEE',
        validateRange: true,
      })
    ).toThrow(AppError);

    expect(() =>
      strategy.calculate({
        areaSqm: 100,
        unitPrice: 16501,
        feeCode: 'SERVICE_FEE',
        validateRange: true,
      })
    ).toThrow(AppError);

    expect(
      strategy.calculate({
        areaSqm: 100,
        unitPrice: MANAGEMENT_FEE_MIN_PRICE,
        feeCode: 'MANAGEMENT_FEE',
        validateRange: true,
      })
    ).toBe(700000);

    expect(() =>
      strategy.calculate({
        areaSqm: 100,
        unitPrice: 6999,
        feeCode: 'MANAGEMENT_FEE',
        validateRange: true,
      })
    ).toThrow(AppError);
  });
});

describe('VoluntaryFeeStrategy', () => {
  const strategy = new VoluntaryFeeStrategy();

  test('returns VOLUNTARY method identifier', () => {
    expect(strategy.getMethod()).toBe('VOLUNTARY');
  });

  test('calculates rounded positive voluntary contribution amount', () => {
    expect(strategy.calculate({ amount: 200000 })).toBe(200000);
    expect(strategy.calculate({ amount: 150000.6 })).toBe(150001);
    expect(strategy.calculate({ unitPrice: 100000 })).toBe(100000);
  });

  test('rejects zero, negative, or invalid amounts by default', () => {
    expect(() => strategy.calculate({ amount: 0 })).toThrow(AppError);
    expect(() => strategy.calculate({ amount: -50000 })).toThrow(AppError);
    expect(() => strategy.calculate({ amount: Number.POSITIVE_INFINITY })).toThrow(AppError);
    expect(() => strategy.calculate({})).toThrow(AppError);
  });

  test('allows zero when allowZero is true but still rejects negative amounts', () => {
    expect(strategy.calculate({ amount: 0, allowZero: true })).toBe(0);
    expect(() => strategy.calculate({ amount: -1, allowZero: true })).toThrow(AppError);
  });
});

describe('FeeCalculator', () => {
  test('throws when calculating before setting a strategy or with invalid strategy', () => {
    const calculator = new FeeCalculator();
    expect(() => calculator.calculate({ areaSqm: 50, unitPrice: 5000 })).toThrow(AppError);
    expect(() => new FeeCalculator({})).toThrow(AppError);
    expect(() => calculator.setStrategy(null)).toThrow(AppError);
  });

  test('switches strategies dynamically via setStrategy', () => {
    const calculator = new FeeCalculator(new AreaBasedFeeStrategy());
    expect(calculator.calculate({ areaSqm: 75.5, unitPrice: 5000 })).toBe(377500);

    calculator.setStrategy(new VoluntaryFeeStrategy());
    expect(calculator.calculate({ amount: 300000 })).toBe(300000);
  });

  test('dispatches registered strategies via calculateByMethod and createDefaultFeeCalculator', () => {
    const calculator = createDefaultFeeCalculator();

    expect(calculator.calculateByMethod('BY_AREA', { areaSqm: 120, unitPrice: 7000 })).toBe(840000);
    expect(calculator.calculateByMethod('VOLUNTARY', { amount: 500000 })).toBe(500000);
    expect(() => calculator.calculateByMethod('UNKNOWN_METHOD', {})).toThrow(AppError);
    expect(() => calculator.registerStrategy('', new AreaBasedFeeStrategy())).toThrow(AppError);
  });
});
