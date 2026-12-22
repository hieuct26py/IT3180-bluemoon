const {
  ParkingFeeStrategy,
  UtilityImportFeeStrategy,
  DEFAULT_MOTORBIKE_PRICE,
  DEFAULT_CAR_PRICE,
  createDefaultFeeCalculator,
} = require('../../../src/patterns/strategies/fee');
const { AppError } = require('../../../src/middlewares/errorHandler');

describe('ParkingFeeStrategy', () => {
  const strategy = new ParkingFeeStrategy();

  test('returns PER_VEHICLE method and computes single/multiple default prices', () => {
    expect(strategy.getMethod()).toBe('PER_VEHICLE');
    expect(strategy.calculate({ vehicleType: 'MOTORBIKE', quantity: 2 })).toBe(
      2 * DEFAULT_MOTORBIKE_PRICE
    );
    expect(strategy.calculate({ vehicleType: 'CAR', count: 1 })).toBe(DEFAULT_CAR_PRICE);
    expect(strategy.calculate({ vehicleType: 'CAR', quantity: 1, unitPrice: 1500000 })).toBe(
      1500000
    );
  });

  test('rejects invalid vehicle types, prices, or negative quantities', () => {
    expect(() => strategy.calculate({ vehicleType: 'TRUCK', quantity: 1 })).toThrow(AppError);
    expect(() => strategy.calculate({ vehicleType: 'CAR', quantity: -1 })).toThrow(AppError);
    expect(() => strategy.calculate({ vehicleType: 'MOTORBIKE', unitPrice: -100 })).toThrow(
      AppError
    );
  });

  test('filters vehicles by registeredAt and unregisteredAt stop-date for the billing period', () => {
    const vehicles = [
      {
        vehicleType: 'MOTORBIKE',
        isActive: true,
        registeredAt: '2026-01-01',
        unregisteredAt: null,
      },
      {
        vehicleType: 'CAR',
        isActive: false,
        registeredAt: '2026-01-01',
        unregisteredAt: '2026-11-30', // Stopped before Dec 2026 -> NOT billed
      },
      {
        vehicleType: 'MOTORBIKE',
        isActive: false,
        registeredAt: '2026-02-01',
        unregisteredAt: '2026-12-10', // Active during Dec 2026 -> billed
      },
      {
        vehicleType: 'CAR',
        isActive: true,
        registeredAt: '2027-01-05', // Registered after Dec 2026 -> NOT billed
        unregisteredAt: null,
      },
    ];

    expect(strategy.calculate({ vehicles, year: 2026, month: 12 })).toBe(
      2 * DEFAULT_MOTORBIKE_PRICE
    );
  });

  test('supports optional pro-rata calculation based on active days in month', () => {
    // June has 30 days. Active from 2026-06-16 to 2026-06-30 = 15 days (50%).
    const vehicles = [
      {
        vehicleType: 'CAR',
        isActive: true,
        registeredAt: '2026-06-16',
        unregisteredAt: null,
      },
    ];
    expect(strategy.calculate({ vehicles, year: 2026, month: 6, proRata: true })).toBe(600000);
  });
});

describe('UtilityImportFeeStrategy', () => {
  const strategy = new UtilityImportFeeStrategy();

  test('returns UTILITY_IMPORT method and validates valid utility records', () => {
    expect(strategy.getMethod()).toBe('UTILITY_IMPORT');
    expect(
      strategy.calculate({
        utilityType: 'ELECTRICITY',
        oldIndex: 100,
        newIndex: 250,
        amount: 450000,
      })
    ).toBe(450000);
    expect(
      strategy.calculate({
        utilityType: 'INTERNET',
        oldIndex: null,
        newIndex: null,
        amount: 220000.4,
      })
    ).toBe(220000);
    expect(
      strategy.calculate({ utilityType: 'WATER', oldIndex: 10, newIndex: 10, amount: 0 })
    ).toBe(0);
  });

  test('rejects invalid utility type, newIndex < oldIndex, or negative amount', () => {
    expect(() => strategy.calculate({ utilityType: 'GAS', amount: 100000 })).toThrow(AppError);
    expect(() =>
      strategy.calculate({
        utilityType: 'ELECTRICITY',
        oldIndex: 200,
        newIndex: 150,
        amount: 100000,
      })
    ).toThrow(AppError);
    expect(() =>
      strategy.calculate({ utilityType: 'WATER', oldIndex: -1, newIndex: 10, amount: 50000 })
    ).toThrow(AppError);
    expect(() => strategy.calculate({ utilityType: 'INTERNET', amount: -100 })).toThrow(AppError);
  });
});

describe('createDefaultFeeCalculator (all 4 strategies)', () => {
  test('registers BY_AREA, VOLUNTARY, PER_VEHICLE, and UTILITY_IMPORT', () => {
    const calculator = createDefaultFeeCalculator();

    expect(calculator.calculateByMethod('BY_AREA', { areaSqm: 75, unitPrice: 7000 })).toBe(525000);
    expect(calculator.calculateByMethod('VOLUNTARY', { amount: 200000 })).toBe(200000);
    expect(
      calculator.calculateByMethod('PER_VEHICLE', { vehicleType: 'MOTORBIKE', quantity: 2 })
    ).toBe(140000);
    expect(
      calculator.calculateByMethod('UTILITY_IMPORT', {
        utilityType: 'ELECTRICITY',
        oldIndex: 10,
        newIndex: 20,
        amount: 35000,
      })
    ).toBe(35000);
  });
});
