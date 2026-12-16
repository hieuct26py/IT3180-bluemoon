const { AppError } = require('../../../middlewares/errorHandler');
const { IFeeCalculationStrategy } = require('./IFeeCalculationStrategy');

/**
 * Chiến lược tính khoản đóng góp tự nguyện theo đợt (Quỹ vì người nghèo, Biển đảo, Khuyến học...).
 * Không ràng buộc mức đóng cố định, nhưng khi ghi nhận giao dịch phải > 0 VND nguyên đồng.
 */
class VoluntaryFeeStrategy extends IFeeCalculationStrategy {
  getMethod() {
    return 'VOLUNTARY';
  }

  /**
   * @param {object} context
   * @param {number} [context.amount] Số tiền hộ dân tự nguyện đóng góp (VND)
   * @param {number} [context.unitPrice] Giá trị fallback khi cấu hình mức gợi ý trên FeeType
   * @param {boolean} [context.allowZero=false] Cho phép 0đ khi khởi tạo mục tham chiếu
   * @returns {number} Số tiền làm tròn nguyên đồng (VND)
   */
  calculate(context = {}) {
    const rawAmount = context.amount !== undefined ? context.amount : context.unitPrice;
    const { allowZero = false } = context;

    if (typeof rawAmount !== 'number' || !Number.isFinite(rawAmount)) {
      throw new AppError(
        400,
        'INVALID_VOLUNTARY_AMOUNT',
        'Số tiền đóng góp tự nguyện không hợp lệ'
      );
    }

    const rounded = Math.round(rawAmount);

    if (allowZero ? rounded < 0 : rounded <= 0) {
      throw new AppError(
        400,
        'INVALID_VOLUNTARY_AMOUNT',
        allowZero
          ? 'Số tiền đóng góp tự nguyện không được âm'
          : 'Số tiền đóng góp tự nguyện phải lớn hơn 0 VND'
      );
    }

    return rounded;
  }
}

module.exports = { VoluntaryFeeStrategy };
