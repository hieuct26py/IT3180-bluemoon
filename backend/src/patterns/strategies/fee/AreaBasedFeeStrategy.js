const { AppError } = require('../../../middlewares/errorHandler');
const { IFeeCalculationStrategy } = require('./IFeeCalculationStrategy');

const SERVICE_FEE_MIN_PRICE = 2500;
const SERVICE_FEE_MAX_PRICE = 16500;
const MANAGEMENT_FEE_MIN_PRICE = 7000;

/**
 * Chiến lược tính phí dựa trên diện tích căn hộ (m²) nhân với đơn giá hiện hành (VND/m²/tháng).
 * Áp dụng cho Phí dịch vụ chung cư (2.500 - 16.500đ/m²) và Phí quản lý chung cư (>= 7.000đ/m²).
 */
class AreaBasedFeeStrategy extends IFeeCalculationStrategy {
  getMethod() {
    return 'BY_AREA';
  }

  /**
   * Kiểm tra khung đơn giá hợp lệ theo quy định chung cư BlueMoon (SRS FR-12).
   */
  validateUnitPrice(feeCode, unitPrice) {
    if (typeof unitPrice !== 'number' || !Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new AppError(400, 'INVALID_UNIT_PRICE', 'Đơn giá tính phí theo diện tích không hợp lệ');
    }

    if (
      feeCode === 'SERVICE_FEE' &&
      (unitPrice < SERVICE_FEE_MIN_PRICE || unitPrice > SERVICE_FEE_MAX_PRICE)
    ) {
      throw new AppError(
        400,
        'INVALID_SERVICE_FEE_RANGE',
        `Đơn giá phí dịch vụ phải nằm trong khoảng ${SERVICE_FEE_MIN_PRICE} - ${SERVICE_FEE_MAX_PRICE} VND/m²`
      );
    }

    if (feeCode === 'MANAGEMENT_FEE' && unitPrice < MANAGEMENT_FEE_MIN_PRICE) {
      throw new AppError(
        400,
        'INVALID_MANAGEMENT_FEE_RANGE',
        `Đơn giá phí quản lý tối thiểu là ${MANAGEMENT_FEE_MIN_PRICE} VND/m²`
      );
    }

    return true;
  }

  /**
   * @param {object} context
   * @param {number} [context.apartmentAreaM2] Diện tích căn hộ (m²) - tương thích ngược
   * @param {number} [context.areaSqm] Diện tích căn hộ theo Prisma schema (m²)
   * @param {number} context.unitPrice Đơn giá (VND/m²)
   * @param {string} [context.feeCode] Mã khoản thu (tùy chọn kiểm tra khung giá)
   * @param {boolean} [context.validateRange=false] Bật kiểm tra khung đơn giá theo feeCode
   * @returns {number} Thành tiền (VND nguyên đồng)
   */
  calculate(context = {}) {
    const area = context.areaSqm !== undefined ? context.areaSqm : context.apartmentAreaM2;
    const { unitPrice, feeCode, validateRange = false } = context;

    if (typeof area !== 'number' || !Number.isFinite(area) || area < 0) {
      throw new AppError(400, 'INVALID_APARTMENT_AREA', 'Diện tích căn hộ (m²) không hợp lệ');
    }

    if (typeof unitPrice !== 'number' || !Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new AppError(400, 'INVALID_UNIT_PRICE', 'Đơn giá tính phí không hợp lệ');
    }

    if (validateRange && feeCode) {
      this.validateUnitPrice(feeCode, unitPrice);
    }

    return Math.round(area * unitPrice);
  }
}

module.exports = {
  AreaBasedFeeStrategy,
  SERVICE_FEE_MIN_PRICE,
  SERVICE_FEE_MAX_PRICE,
  MANAGEMENT_FEE_MIN_PRICE,
};
