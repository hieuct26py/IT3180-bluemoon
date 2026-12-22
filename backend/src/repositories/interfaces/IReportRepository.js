/**
 * Interface (Abstract Base Class) cho Repository trích xuất dữ liệu Báo cáo (FR-20).
 */
class IReportRepository {
  async findMonthlyReportData(_billingPeriodId) {
    throw new Error('IReportRepository.findMonthlyReportData() must be implemented by subclass');
  }

  async findVoluntaryReportData(_filters) {
    throw new Error('IReportRepository.findVoluntaryReportData() must be implemented by subclass');
  }

  async findUtilityReportData(_filters) {
    throw new Error('IReportRepository.findUtilityReportData() must be implemented by subclass');
  }
}

module.exports = { IReportRepository };
