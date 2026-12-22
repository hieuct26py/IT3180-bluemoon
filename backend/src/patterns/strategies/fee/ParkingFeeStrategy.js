const { AppError } = require('../../../middlewares/errorHandler');
const { IFeeCalculationStrategy } = require('./IFeeCalculationStrategy');

const DEFAULT_MOTORBIKE_PRICE = 70000;
const DEFAULT_CAR_PRICE = 1200000;

const PARKING_DEFAULT_PRICES = Object.freeze({
  MOTORBIKE: DEFAULT_MOTORBIKE_PRICE,
  CAR: DEFAULT_CAR_PRICE,
});

function toDateOnly(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Chiến lược tính phí gửi xe hàng tháng theo phương tiện (v2.0 - FR-22).
 * Đơn giá mặc định: 70.000đ/xe máy/tháng và 1.200.000đ/ô tô/tháng.
 * Hỗ trợ lọc phương tiện có hiệu lực trong kỳ thu (registeredAt / unregisteredAt)
 * và tùy chọn tính pro-rata theo số ngày gửi thực tế trong tháng.
 */
class ParkingFeeStrategy extends IFeeCalculationStrategy {
  getMethod() {
    return 'PER_VEHICLE';
  }

  resolveUnitPrice(vehicleType, overrideUnitPrice) {
    const type = String(vehicleType || '').toUpperCase();
    if (!Object.prototype.hasOwnProperty.call(PARKING_DEFAULT_PRICES, type)) {
      throw new AppError(
        400,
        'INVALID_VEHICLE_TYPE',
        `Loại phương tiện '${vehicleType}' không hợp lệ (chỉ hỗ trợ MOTORBIKE hoặc CAR)`
      );
    }

    const price =
      overrideUnitPrice !== undefined && overrideUnitPrice !== null
        ? overrideUnitPrice
        : PARKING_DEFAULT_PRICES[type];

    if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) {
      throw new AppError(400, 'INVALID_UNIT_PRICE', 'Đơn giá gửi xe không hợp lệ');
    }

    return Math.round(price);
  }

  /**
   * Kiểm tra một phương tiện có phát sinh phí trong tháng (year, month) hay không.
   */
  isVehicleBillableForPeriod(vehicle, year, month) {
    if (!vehicle) return false;

    const periodStart = new Date(Date.UTC(year, month - 1, 1));
    const periodEnd = new Date(Date.UTC(year, month, 0)); // Ngày cuối cùng của tháng

    const registeredAt = toDateOnly(vehicle.registeredAt);
    const unregisteredAt = toDateOnly(vehicle.unregisteredAt);

    if (registeredAt && registeredAt > periodEnd) {
      return false;
    }

    if (unregisteredAt) {
      return unregisteredAt >= periodStart;
    }

    return vehicle.isActive !== false;
  }

  /**
   * Tính hệ số ngày gửi thực tế nếu bật proRata (mặc định tính trọn tháng).
   */
  calculateProratedAmount(vehicle, unitPrice, year, month) {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const periodStart = new Date(Date.UTC(year, month - 1, 1));
    const periodEnd = new Date(Date.UTC(year, month, 0));

    const registeredAt = toDateOnly(vehicle.registeredAt);
    const unregisteredAt = toDateOnly(vehicle.unregisteredAt);

    const effectiveStart = registeredAt && registeredAt > periodStart ? registeredAt : periodStart;
    const effectiveEnd = unregisteredAt && unregisteredAt < periodEnd ? unregisteredAt : periodEnd;

    if (effectiveEnd < effectiveStart) {
      return 0;
    }

    const msPerDay = 24 * 60 * 60 * 1000;
    const activeDays = Math.floor((effectiveEnd - effectiveStart) / msPerDay) + 1;
    return Math.round((unitPrice * activeDays) / daysInMonth);
  }

  /**
   * @param {object} context
   * @param {Array<object>} [context.vehicles] Danh sách phương tiện của hộ (tính tổng cả mảng)
   * @param {string} [context.vehicleType] MOTORBIKE | CAR (khi tính đơn lẻ)
   * @param {number} [context.quantity] Số lượng xe (hoặc context.count)
   * @param {number} [context.unitPrice] Đơn giá ghi đè (VND/xe/tháng)
   * @param {object} [context.prices] Bản đồ đơn giá ghi đè { MOTORBIKE, CAR }
   * @param {number} [context.year] Năm kỳ thu (dùng để lọc theo ngày đăng ký/ngừng gửi)
   * @param {number} [context.month] Tháng kỳ thu (1..12)
   * @param {boolean} [context.proRata=false] Bật tính phí theo số ngày gửi thực tế
   * @returns {number} Tổng phí gửi xe (VND nguyên đồng)
   */
  calculate(context = {}) {
    if (Array.isArray(context.vehicles)) {
      const { year, month, prices = {}, proRata = false } = context;
      const hasPeriod =
        Number.isInteger(year) && Number.isInteger(month) && month >= 1 && month <= 12;

      return context.vehicles.reduce((sum, vehicle) => {
        const billable = hasPeriod
          ? this.isVehicleBillableForPeriod(vehicle, year, month)
          : vehicle?.isActive !== false;

        if (!billable) {
          return sum;
        }

        const type = String(vehicle.vehicleType || '').toUpperCase();
        const unitPrice = this.resolveUnitPrice(type, prices[type]);
        const amount =
          hasPeriod && proRata
            ? this.calculateProratedAmount(vehicle, unitPrice, year, month)
            : unitPrice;

        return sum + amount;
      }, 0);
    }

    const quantity = context.quantity !== undefined ? context.quantity : (context.count ?? 1);
    if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 0) {
      throw new AppError(400, 'INVALID_VEHICLE_COUNT', 'Số lượng phương tiện không hợp lệ');
    }

    const unitPrice = this.resolveUnitPrice(context.vehicleType, context.unitPrice);
    return Math.round(unitPrice * quantity);
  }
}

module.exports = {
  ParkingFeeStrategy,
  DEFAULT_MOTORBIKE_PRICE,
  DEFAULT_CAR_PRICE,
  PARKING_DEFAULT_PRICES,
};
