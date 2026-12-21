const { AppError } = require('../../../middlewares/errorHandler');
const { IFeeCalculationStrategy } = require('./IFeeCalculationStrategy');

const UTILITY_TYPES = Object.freeze(['ELECTRICITY', 'WATER', 'INTERNET']);

const UTILITY_FEE_CODES = Object.freeze({
  ELECTRICITY: 'UTILITY_ELECTRICITY',
  WATER: 'UTILITY_WATER',
  INTERNET: 'UTILITY_INTERNET',
});

/**
 * Chiến lược tính khoản thu hộ Điện - Nước - Internet từ bảng kê import (v2.0 - FR-23).
 * Kiểm tra loại dịch vụ, chỉ số mới >= chỉ số cũ (nếu có) và số tiền nguyên đồng >= 0.
 */
class UtilityImportFeeStrategy extends IFeeCalculationStrategy {
  getMethod() {
    return 'UTILITY_IMPORT';
  }

  /**
   * @param {object} context
   * @param {string} [context.utilityType] ELECTRICITY | WATER | INTERNET
   * @param {number|null} [context.oldIndex] Chỉ số cũ
   * @param {number|null} [context.newIndex] Chỉ số mới
   * @param {number} context.amount Số tiền cước từ nhà cung cấp (VND)
   * @returns {number} Số tiền thu hộ đã làm tròn nguyên đồng (VND)
   */
  calculate(context = {}) {
    const { utilityType, oldIndex, newIndex, amount } = context;

    if (utilityType !== undefined && utilityType !== null) {
      const normalizedType = String(utilityType).toUpperCase();
      if (!UTILITY_TYPES.includes(normalizedType)) {
        throw new AppError(
          400,
          'INVALID_UTILITY_TYPE',
          `Loại dịch vụ thu hộ '${utilityType}' không hợp lệ (ELECTRICITY | WATER | INTERNET)`
        );
      }
    }

    const hasOld = oldIndex !== undefined && oldIndex !== null;
    const hasNew = newIndex !== undefined && newIndex !== null;

    if (hasOld) {
      if (typeof oldIndex !== 'number' || !Number.isFinite(oldIndex) || oldIndex < 0) {
        throw new AppError(400, 'INVALID_UTILITY_INDEX', 'Chỉ số cũ phải là số không âm');
      }
    }

    if (hasNew) {
      if (typeof newIndex !== 'number' || !Number.isFinite(newIndex) || newIndex < 0) {
        throw new AppError(400, 'INVALID_UTILITY_INDEX', 'Chỉ số mới phải là số không âm');
      }
    }

    if (hasOld && hasNew && newIndex < oldIndex) {
      throw new AppError(
        400,
        'INVALID_UTILITY_INDEX',
        'Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ'
      );
    }

    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
      throw new AppError(400, 'INVALID_UTILITY_AMOUNT', 'Số tiền thu hộ phải là số >= 0 VND');
    }

    return Math.round(amount);
  }
}

module.exports = {
  UtilityImportFeeStrategy,
  UTILITY_TYPES,
  UTILITY_FEE_CODES,
};
