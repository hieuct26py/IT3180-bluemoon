const { StatsService } = require('../services/stats.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo StatsController hỗ trợ inject StatsService khi Unit Test.
 */
function createStatsController(statsService = new StatsService()) {
  const getDashboardStats = async (_req, res, next) => {
    try {
      const data = await statsService.getDashboardStats();
      return sendSuccess(res, data, 200);
    } catch (error) {
      return next(error);
    }
  };

  const getStatsByPeriod = async (req, res, next) => {
    try {
      const data = await statsService.getStatsByPeriod(req.query);
      return sendSuccess(res, data, 200);
    } catch (error) {
      return next(error);
    }
  };

  const getVoluntaryStats = async (req, res, next) => {
    try {
      const data = await statsService.getVoluntaryStats(req.query);
      return sendSuccess(res, data, 200);
    } catch (error) {
      return next(error);
    }
  };

  const getDebtors = async (req, res, next) => {
    try {
      const { items, meta } = await statsService.getDebtors(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const getV2Summary = async (req, res, next) => {
    try {
      const data = await statsService.getV2Summary(req.query);
      return sendSuccess(res, data, 200);
    } catch (error) {
      return next(error);
    }
  };

  return {
    getDashboardStats,
    getStatsByPeriod,
    getVoluntaryStats,
    getDebtors,
    getV2Summary,
  };
}

const defaultController = createStatsController();

module.exports = {
  createStatsController,
  ...defaultController,
};
