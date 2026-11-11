class AreaBasedFeeStrategy {
  calculate({ apartmentAreaM2, unitPrice }) {
    return Math.round(apartmentAreaM2 * unitPrice);
  }
}

module.exports = { AreaBasedFeeStrategy };
