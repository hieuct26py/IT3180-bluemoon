const { AppError } = require('../../../middlewares/errorHandler');

/**
 * Context class của Strategy Pattern quản lý và lựa chọn chiến lược xuất báo cáo theo format.
 */
class ReportExporter {
  constructor(strategies = []) {
    this.strategies = new Map();
    for (const strategy of strategies) {
      this.register(strategy);
    }
  }

  register(strategy) {
    if (
      !strategy ||
      typeof strategy.getFormat !== 'function' ||
      typeof strategy.export !== 'function'
    ) {
      throw new TypeError('Export strategy phải cài đặt getFormat() và export()');
    }

    const key = String(strategy.getFormat()).trim().toLowerCase();
    this.strategies.set(key, strategy);
  }

  getStrategy(format) {
    const key = String(format || '')
      .trim()
      .toLowerCase();
    const strategy = this.strategies.get(key);
    if (!strategy) {
      const supported = Array.from(this.strategies.keys()).join(', ');
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Định dạng xuất báo cáo '${format}' không được hỗ trợ. Chỉ chấp nhận: ${supported}.`
      );
    }
    return strategy;
  }

  async export(format, reportSpec) {
    const strategy = this.getStrategy(format);
    const buffer = await strategy.export(reportSpec);
    return {
      buffer,
      contentType: strategy.getContentType(),
      extension: strategy.getFileExtension(),
      format: strategy.getFormat(),
    };
  }
}

module.exports = { ReportExporter };
