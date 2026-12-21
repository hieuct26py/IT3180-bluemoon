const { IFeeCalculationStrategy } = require('./IFeeCalculationStrategy');
const { FeeCalculator } = require('./FeeCalculator');
const {
  AreaBasedFeeStrategy,
  SERVICE_FEE_MIN_PRICE,
  SERVICE_FEE_MAX_PRICE,
  MANAGEMENT_FEE_MIN_PRICE,
} = require('./AreaBasedFeeStrategy');
const { VoluntaryFeeStrategy } = require('./VoluntaryFeeStrategy');
const {
  ParkingFeeStrategy,
  DEFAULT_MOTORBIKE_PRICE,
  DEFAULT_CAR_PRICE,
  PARKING_DEFAULT_PRICES,
} = require('./ParkingFeeStrategy');
const {
  UtilityImportFeeStrategy,
  UTILITY_TYPES,
  UTILITY_FEE_CODES,
} = require('./UtilityImportFeeStrategy');

function createDefaultFeeCalculator() {
  const calculator = new FeeCalculator();
  calculator.registerStrategy('BY_AREA', new AreaBasedFeeStrategy());
  calculator.registerStrategy('VOLUNTARY', new VoluntaryFeeStrategy());
  calculator.registerStrategy('PER_VEHICLE', new ParkingFeeStrategy());
  calculator.registerStrategy('UTILITY_IMPORT', new UtilityImportFeeStrategy());
  return calculator;
}

module.exports = {
  IFeeCalculationStrategy,
  FeeCalculator,
  AreaBasedFeeStrategy,
  VoluntaryFeeStrategy,
  ParkingFeeStrategy,
  UtilityImportFeeStrategy,
  SERVICE_FEE_MIN_PRICE,
  SERVICE_FEE_MAX_PRICE,
  MANAGEMENT_FEE_MIN_PRICE,
  DEFAULT_MOTORBIKE_PRICE,
  DEFAULT_CAR_PRICE,
  PARKING_DEFAULT_PRICES,
  UTILITY_TYPES,
  UTILITY_FEE_CODES,
  createDefaultFeeCalculator,
};
