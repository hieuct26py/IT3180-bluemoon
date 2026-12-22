/**
 * Interface (Abstract Base Class) cho Repository thống kê & tra cứu công nợ (FR-17..FR-19).
 */
class IStatsRepository {
  async getDashboardAggregates() {
    throw new Error('IStatsRepository.getDashboardAggregates() must be implemented by subclass');
  }

  async getPeriodStats(_filters) {
    throw new Error('IStatsRepository.getPeriodStats() must be implemented by subclass');
  }

  async getVoluntaryStats(_filters) {
    throw new Error('IStatsRepository.getVoluntaryStats() must be implemented by subclass');
  }

  async findDebtors(_filters) {
    throw new Error('IStatsRepository.findDebtors() must be implemented by subclass');
  }

  async getV2SummaryData(_filters) {
    throw new Error('IStatsRepository.getV2SummaryData() must be implemented by subclass');
  }
}

module.exports = { IStatsRepository };
