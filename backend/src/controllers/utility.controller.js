const { UtilityService } = require('../services/utility.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo UtilityController hỗ trợ inject UtilityService khi Unit Test.
 */
function createUtilityController(utilityService = new UtilityService()) {
  const downloadTemplate = async (req, res, next) => {
    try {
      const { format } = req.query;
      const result = await utilityService.generateTemplate(format);
      res.setHeader('Content-Type', result.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
      return res.status(200).send(result.buffer);
    } catch (error) {
      return next(error);
    }
  };

  const previewImport = async (req, res, next) => {
    try {
      const result = await utilityService.previewImport({
        billingPeriodId: req.body?.billingPeriodId,
        csvContent: req.body?.csvContent,
        fileBase64: req.body?.fileBase64,
        fileName: req.body?.fileName,
        rows: req.body?.rows,
        uploadedFile: req.uploadedFile ?? null,
      });
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  const commitImport = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await utilityService.commitImport(req.body, actorUserId);
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  };

  return {
    downloadTemplate,
    previewImport,
    commitImport,
  };
}

const defaultController = createUtilityController();

module.exports = {
  createUtilityController,
  ...defaultController,
};
