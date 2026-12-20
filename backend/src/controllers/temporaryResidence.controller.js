const {
  TemporaryResidenceService,
  buildAuthorityCsv,
  buildAuthorityXlsxBuffer,
} = require('../services/temporaryResidence.service');
const { sendSuccess } = require('../lib/response');

const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Factory tạo TemporaryResidenceController hỗ trợ inject Service khi Unit Test.
 */
function createTemporaryResidenceController(service = new TemporaryResidenceService()) {
  const listTemporaryResidences = async (req, res, next) => {
    try {
      const { items, meta } = await service.listTemporaryResidences(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const createTemporaryResidence = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await service.createTemporaryResidence(req.body, actorUserId);
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  };

  const updateTemporaryResidence = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await service.updateTemporaryResidence(req.params.id, req.body, actorUserId);
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  const exportForAuthority = async (req, res, next) => {
    try {
      const format = req.query.format || 'json';
      const data = await service.getAuthorityExport(req.query);

      if (format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="du-lieu-cu-tru.csv"');
        return res.status(200).send(buildAuthorityCsv(data));
      }

      if (format === 'xlsx') {
        const buffer = await buildAuthorityXlsxBuffer(data);
        res.setHeader('Content-Type', XLSX_CONTENT_TYPE);
        res.setHeader('Content-Disposition', 'attachment; filename="du-lieu-cu-tru.xlsx"');
        return res.status(200).send(buffer);
      }

      return sendSuccess(res, data, 200);
    } catch (error) {
      return next(error);
    }
  };

  return {
    listTemporaryResidences,
    createTemporaryResidence,
    updateTemporaryResidence,
    exportForAuthority,
  };
}

const defaultController = createTemporaryResidenceController();

module.exports = {
  createTemporaryResidenceController,
  ...defaultController,
};
