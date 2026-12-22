const { ReportService } = require('../services/report.service');

/**
 * Factory tạo ReportController hỗ trợ inject ReportService khi Unit Test.
 */
function createReportController(reportService = new ReportService()) {
  const exportMonthlyReport = async (req, res, next) => {
    try {
      const { buffer, contentType, filename } = await reportService.exportMonthlyReport(req.query);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(buffer);
    } catch (error) {
      return next(error);
    }
  };

  const exportVoluntaryReport = async (req, res, next) => {
    try {
      const { buffer, contentType, filename } = await reportService.exportVoluntaryReport(
        req.query
      );
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(buffer);
    } catch (error) {
      return next(error);
    }
  };

  const exportUtilityReport = async (req, res, next) => {
    try {
      const { buffer, contentType, filename } = await reportService.exportUtilityReport(req.query);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(buffer);
    } catch (error) {
      return next(error);
    }
  };

  return {
    exportMonthlyReport,
    exportVoluntaryReport,
    exportUtilityReport,
  };
}

const defaultController = createReportController();

module.exports = {
  createReportController,
  ...defaultController,
};
