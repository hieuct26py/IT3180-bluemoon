const express = require('express');
const request = require('supertest');
const ExcelJS = require('exceljs');
const { utilityReportQuerySchema } = require('../../../src/validators/report.validator');
const { ReportService } = require('../../../src/services/report.service');
const { createReportController } = require('../../../src/controllers/report.controller');
const { createReportRoutes } = require('../../../src/routes/report.routes');
const { AppError, errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

const PERIOD_ID = '11111111-1111-4111-8111-111111111111';

describe('Reports v2 utility reconciliation export (FR-24)', () => {
  const sampleUtilityData = {
    billingPeriod: {
      id: PERIOD_ID,
      code: '2026-12',
      name: 'Tháng 12/2026',
      year: 2026,
      month: 12,
    },
    utilityBills: [
      {
        id: 'ub-1',
        utilityType: 'ELECTRICITY',
        oldIndex: 100,
        newIndex: 250.5,
        amount: 600000,
        status: 'PAID',
        apartment: { code: '601', floor: 6 },
        billingPeriod: { id: PERIOD_ID, code: '2026-12', name: 'Tháng 12/2026' },
      },
      {
        id: 'ub-2',
        utilityType: 'INTERNET',
        oldIndex: null,
        newIndex: null,
        amount: 250000,
        status: 'IMPORTED',
        apartment: { code: '601', floor: 6 },
        billingPeriod: { id: PERIOD_ID, code: '2026-12', name: 'Tháng 12/2026' },
      },
    ],
  };

  describe('utilityReportQuerySchema', () => {
    test('defaults format to xlsx and validates optional filters', () => {
      expect(utilityReportQuerySchema.parse({})).toEqual({ format: 'xlsx' });
      expect(
        utilityReportQuerySchema.parse({
          billingPeriodId: PERIOD_ID,
          utilityType: 'WATER',
          status: 'BILLED',
          format: 'csv',
        })
      ).toEqual({
        billingPeriodId: PERIOD_ID,
        utilityType: 'WATER',
        status: 'BILLED',
        format: 'csv',
      });
      expect(utilityReportQuerySchema.safeParse({ utilityType: 'GAS' }).success).toBe(false);
      expect(utilityReportQuerySchema.safeParse({ status: 'UNKNOWN' }).success).toBe(false);
      expect(utilityReportQuerySchema.safeParse({ format: 'pdf' }).success).toBe(false);
    });
  });

  describe('ReportService.exportUtilityReport', () => {
    test('exports valid UTF-8 BOM CSV with consumption and total summary row', async () => {
      const mockRepo = {
        findUtilityReportData: jest.fn().mockResolvedValueOnce(sampleUtilityData),
      };
      const service = new ReportService({ reportRepository: mockRepo });

      const csvExport = await service.exportUtilityReport({
        billingPeriodId: PERIOD_ID,
        format: 'csv',
      });
      const text = csvExport.buffer.toString('utf8');

      expect(csvExport.filename).toBe('bluemoon-utilities-2026-12.csv');
      expect(text.startsWith('\uFEFF')).toBe(true);
      expect(text).toContain(
        '"Loại dịch vụ","Chỉ số cũ","Chỉ số mới","Tiêu thụ","Số tiền (VND)","Trạng thái"'
      );
      expect(text).toContain('"Tiền điện","100","250.5","150.5","600000","Đã thu hộ"');
      expect(text).toContain('"Internet","","","","250000","Đã import"');
      expect(text).toContain('"TỔNG CỘNG","2 dòng","","","","","","850000"');
    });

    test('exports valid XLSX without billingPeriodId and handles slash in billingPeriod.code', async () => {
      const mockRepo = {
        findUtilityReportData: jest
          .fn()
          .mockResolvedValueOnce({
            billingPeriod: null,
            utilityBills: sampleUtilityData.utilityBills,
          })
          .mockResolvedValueOnce({
            ...sampleUtilityData,
            billingPeriod: { ...sampleUtilityData.billingPeriod, code: '12/2026' },
          }),
      };
      const service = new ReportService({ reportRepository: mockRepo });

      const allExport = await service.exportUtilityReport({ format: 'xlsx' });
      expect(allExport.filename).toBe('bluemoon-utilities-all.xlsx');
      const allBook = new ExcelJS.Workbook();
      await allBook.xlsx.load(allExport.buffer);
      const allSheet = allBook.getWorksheet('Doi soat thu ho');
      expect(allSheet).toBeDefined();
      expect(allSheet.getRow(7).getCell(9).value).toBe(850000);

      const slashExport = await service.exportUtilityReport({
        billingPeriodId: PERIOD_ID,
        format: 'xlsx',
      });
      expect(slashExport.filename).toBe('bluemoon-utilities-12-2026.xlsx');
      const slashBook = new ExcelJS.Workbook();
      await slashBook.xlsx.load(slashExport.buffer);
      expect(slashBook.getWorksheet('Thu ho 12-2026')).toBeDefined();
    });

    test('throws 404 when billingPeriodId does not exist', async () => {
      const mockRepo = {
        findUtilityReportData: jest.fn().mockResolvedValueOnce(null),
      };
      const service = new ReportService({ reportRepository: mockRepo });

      await expect(
        service.exportUtilityReport({ billingPeriodId: PERIOD_ID })
      ).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      });
    });
  });

  describe('GET /api/reports/export/utilities RBAC', () => {
    function buildApp({ role = 'ACCOUNTANT', authenticated = true }) {
      const mockRepo = {
        findUtilityReportData: jest.fn().mockResolvedValue(sampleUtilityData),
      };
      const app = express();
      app.use(
        '/api/reports',
        createReportRoutes({
          reportController: createReportController(
            new ReportService({ reportRepository: mockRepo })
          ),
          authenticate: (req, _res, next) => {
            if (!authenticated) {
              return next(new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập'));
            }
            req.user = { sub: 'u1', role };
            return next();
          },
          verifyActiveUser: (_req, _res, next) => next(),
          requireRole,
        })
      );
      app.use(errorHandler);
      return app;
    }

    test('enforces 401 unauthenticated, 403 STAFF, 400 invalid filter and 200 for ACCOUNTANT/ADMIN', async () => {
      expect(
        (await request(buildApp({ authenticated: false })).get('/api/reports/export/utilities'))
          .status
      ).toBe(401);
      expect(
        (await request(buildApp({ role: 'STAFF' })).get('/api/reports/export/utilities')).status
      ).toBe(403);

      const accountantApp = buildApp({ role: 'ACCOUNTANT' });
      expect(
        (await request(accountantApp).get('/api/reports/export/utilities?utilityType=GAS')).status
      ).toBe(400);
      expect(
        (await request(accountantApp).get('/api/reports/export/utilities?format=pdf')).status
      ).toBe(400);

      const csvRes = await request(accountantApp).get(
        `/api/reports/export/utilities?billingPeriodId=${PERIOD_ID}&format=csv`
      );
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.headers['content-disposition']).toContain('bluemoon-utilities-2026-12.csv');

      const adminRes = await request(buildApp({ role: 'ADMIN' }))
        .get('/api/reports/export/utilities?format=xlsx')
        .buffer(true)
        .parse((res, cb) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => cb(null, Buffer.concat(chunks)));
        });
      expect(adminRes.status).toBe(200);
      expect(adminRes.headers['content-type']).toContain(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      expect(adminRes.body.length).toBeGreaterThan(0);
    });
  });
});
