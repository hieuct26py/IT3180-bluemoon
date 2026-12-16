const { IFeeCalculationStrategy } = require('./IFeeCalculationStrategy');
const { FeeCalculator } = require('./FeeCalculator');
const {
  AreaBasedFeeStrategy,
  SERVICE_FEE_MIN_PRICE,
  SERVICE_FEE_MAX_PRICE,
  MANAGEMENT_FEE_MIN_PRICE,
} = require('./AreaBasedFeeStrategy');
const { VoluntaryFeeStrategy } = require('./VoluntaryFeeStrategy');

function createDefaultFeeCalculator() {
  const calculator = new FeeCalculator();
  calculator.registerStrategy('BY_AREA', new AreaBasedFeeStrategy());
  calculator.registerStrategy('VOLUNTARY', new VoluntaryFeeStrategy());
  return calculator;
}

module.exports = {
  IFeeCalculationStrategy,
  FeeCalculator,
  AreaBasedFeeStrategy,
  VoluntaryFeeStrategy,
  SERVICE_FEE_MIN_PRICE,
  SERVICE_FEE_MAX_PRICE,
  MANAGEMENT_FEE_MIN_PRICE,
  createDefaultFeeCalculator,
};
