const { AreaBasedFeeStrategy } = require('../../src/patterns/strategies/fee/AreaBasedFeeStrategy');

describe('AreaBasedFeeStrategy', () => {
  it('calculates monthly fee based on apartment area and unit price', () => {
    const strategy = new AreaBasedFeeStrategy();
    expect(strategy.calculate({ apartmentAreaM2: 75.5, unitPrice: 7000 })).toBe(528500);
  });
});
