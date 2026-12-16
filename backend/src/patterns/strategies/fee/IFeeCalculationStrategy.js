/**
 * Interface (Abstract Base Class) cho Strategy Pattern tính phí chung cư BlueMoon.
 * Mọi Concrete Strategy (AreaBased, Voluntary, Parking, UtilityImport) phải kế thừa
 * và cài đặt phương thức calculate(context).
 */
class IFeeCalculationStrategy {
  /**
   * @param {object} _context Dữ liệu đầu vào tùy theo từng chiến lược tính phí.
   * @returns {number} Số tiền phí tính được (VND nguyên đồng).
   */
  calculate(_context) {
    throw new Error('IFeeCalculationStrategy.calculate() must be implemented by subclass');
  }

  /**
   * @returns {string} Phương thức tính phí (FeeCalculationMethod enum) mà strategy xử lý.
   */
  getMethod() {
    throw new Error('IFeeCalculationStrategy.getMethod() must be implemented by subclass');
  }
}

module.exports = { IFeeCalculationStrategy };
