const express = require('express');
const request = require('supertest');
const ExcelJS = require('exceljs');
const {
  monthlyReportQuerySchema,
  voluntaryReportQuerySchema,
} = require('../../../src/validators/report.validator');
const { ReportService } = require('../../../src/services/report.service');
const { createReportController } = require('../../../src/controllers/report.controller');
const { createReportRoutes } = require('../../../src/routes/report.routes');
const { AppError, errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Reports v1 endpoints (FR-20)', () => {
  const periodId = '11111111-1111-4111-8111-111111111111';

  const sampleMonthlyData = {
    billingPeriod: {
      id: periodId,
      code: '2026-12',
      name: 'Tháng 12/2026',
      year: 2026,
      month: 12,
    },
    invoices: [
      {
        id: 'inv-1',
        totalAmount: 906000,
        paidAmount: 500000,
        status: 'PARTIAL',
        household: {
          householdCode: 'HK-601',
          apartment: { code: '601', floor: 6 },
          headResident: { fullName: 'Nguyễn Văn An' },
        },
        items: [
          { feeTypeId: 'f1', feeName: 'Phí dịch vụ', amount: 377500 },
          { feeTypeId: 'f2', feeName: 'Phí quản lý', amount: 528500 },
        ],
      },
      {
        id: 'inv-2',
        totalAmount: 1440000,
        paidAmount: 1440000,
        status: 'PAID',
        household: {
          householdCode: 'HK-K101',
          apartment: { code: 'K101', floor: 1 },
          headResident: { fullName: 'Trần Thị Bình' },
        },
        items: [
          { feeTypeId: 'f1', feeName: 'Phí dịch vụ', amount: 600000 },
          { feeTypeId: 'f2', feeName: 'Phí quản lý', amount: 840000 },
        ],
      },
    ],
  };

  const sampleVoluntaryData = {
    feeTypes: [
      { id: 'v1', code: 'POOR', name: 'Quỹ vì người nghèo' },
      { id: 'v2', code: 'SEA', name: 'Quỹ vì biển đảo' },
    ],
    payments: [
      {
        householdId: 'hh-1',
        feeTypeId: 'v1',
        amount: 200000,
        household: {
          householdCode: 'HK-601',
          apartment: { code: '601' },
          headResident: { fullName: 'Nguyễn Văn An' },
        },
      },
      {
        householdId: 'hh-1',
        feeTypeId: 'v1',
        amount: 100000,
        household: {
          householdCode: 'HK-601',
          apartment: { code: '601' },
          headResident: { fullName: 'Nguyễn Văn An' },
        },
      },
      {
        householdId: 'hh-1',
        feeTypeId: 'v2',
        amount: 500000,
        household: {
          householdCode: 'HK-601',
          apartment: { code: '601' },
          headResident: { fullName: 'Nguyễn Văn An' },
        },
      },
    ],
  };

  describe('Validators', () => {
    test('monthlyReportQuerySchema requires UUID billingPeriodId and defaults format=xlsx', () => {
      expect(monthlyReportQuerySchema.parse({ billingPeriodId: periodId })).toEqual({
        billingPeriodId: periodId,
        format: 'xlsx',
      });
      expect(() => monthlyReportQuerySchema.parse({ billingPeriodId: 'bad-id' })).toThrow();
      expect(() =>
        monthlyReportQuerySchema.parse({ billingPeriodId: periodId, format: 'pdf' })
      ).toThrow();
    });

    test('voluntaryReportQuerySchema rejects to earlier than from', () => {
      expect(() =>
        voluntaryReportQuerySchema.parse({ from: '2026-12-10', to: '2026-12-01' })
      ).toThrow();
    });
  });

  describe('ReportService', () => {
    test('exportMonthlyReport throws 404 for unknown period and builds dynamic fee columns + totals', async () => {
      const mockRepo = {
        findMonthlyReportData: jest.fn().mockResolvedValueOnce(null),
      };
      const service = new ReportService({ reportRepository: mockRepo });

      await expect(
        service.exportMonthlyReport({ billingPeriodId: periodId })
      ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });

      mockRepo.findMonthlyReportData.mockResolvedValueOnce(sampleMonthlyData);
      const csvExport = await service.exportMonthlyReport({
        billingPeriodId: periodId,
        format: 'csv',
      });
      const csvText = csvExport.buffer.toString('utf8');
      expect(csvExport.filename).toBe('bluemoon-2026-12.csv');
      expect(csvText).toContain('"Phí dịch vụ","Phí quản lý","Tổng phải thu","Đã thu","Còn nợ"');
      expect(csvText).toContain('"977500","1368500","2346000","1940000","406000"');
    });

    test('exportVoluntaryReport builds Hình 1-1 columns with grouped household contributions and blank Ký nhận', async () => {
      const mockRepo = {
        findVoluntaryReportData: jest.fn().mockResolvedValueOnce(sampleVoluntaryData),
      };
      const service = new ReportService({ reportRepository: mockRepo });

      const xlsxExport = await service.exportVoluntaryReport({ format: 'xlsx' });
      expect(xlsxExport.filename).toBe('bluemoon-voluntary-fund.xlsx');

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(xlsxExport.buffer);
      const sheet = workbook.getWorksheet('So Quy Tu Nguyen');
      expect(sheet).toBeDefined();
      expect(sheet.getRow(4).values.slice(1)).toEqual([
        'STT',
        'Căn hộ / Chủ hộ',
        'Mã hộ',
        'Quỹ vì người nghèo',
        'Quỹ vì biển đảo',
        'Tổng cộng',
        'Ký nhận',
      ]);
      // Row 5 = HK-601 (grouped 200k + 100k = 300k for Quỹ người nghèo, 500k Quỹ biển đảo, total 800k, blank signature)
      expect(sheet.getRow(5).getCell(2).value).toBe('601 - Nguyễn Văn An');
      expect(sheet.getRow(5).getCell(4).value).toBe(300000);
      expect(sheet.getRow(5).getCell(5).value).toBe(500000);
      expect(sheet.getRow(5).getCell(6).value).toBe(800000);
      expect(sheet.getRow(5).getCell(7).value).toBe('');
      // Row 6 = summary total
      expect(sheet.getRow(6).getCell(6).value).toBe(800000);
    });
  });

  describe('Report Routes RBAC', () => {
    function buildApp({ role = 'ACCOUNTANT', authenticated = true }) {
      const mockRepo = {
        findMonthlyReportData: jest.fn().mockResolvedValue(sampleMonthlyData),
        findVoluntaryReportData: jest.fn().mockResolvedValue(sampleVoluntaryData),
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

    test('enforces auth (401), forbids STAFF (403) and streams files for ACCOUNTANT/ADMIN (200)', async () => {
      expect(
        (
          await request(buildApp({ authenticated: false })).get(
            `/api/reports/export/monthly?billingPeriodId=${periodId}`
          )
        ).status
      ).toBe(401);

      const staffApp = buildApp({ role: 'STAFF' });
      expect(
        (await request(staffApp).get(`/api/reports/export/monthly?billingPeriodId=${periodId}`))
          .status
      ).toBe(403);
      expect((await request(staffApp).get('/api/reports/export/voluntary')).status).toBe(403);

      const accountantApp = buildApp({ role: 'ACCOUNTANT' });
      const monthlyRes = await request(accountantApp).get(
        `/api/reports/export/monthly?billingPeriodId=${periodId}&format=csv`
      );
      expect(monthlyRes.status).toBe(200);
      expect(monthlyRes.headers['content-type']).toContain('text/csv');
      expect(monthlyRes.headers['content-disposition']).toContain('bluemoon-2026-12.csv');

      const voluntaryRes = await request(accountantApp)
        .get('/api/reports/export/voluntary?format=xlsx')
        .buffer(true)
        .parse((res, cb) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => cb(null, Buffer.concat(chunks)));
        });
      expect(voluntaryRes.status).toBe(200);
      expect(voluntaryRes.headers['content-type']).toContain(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      expect(voluntaryRes.headers['content-disposition']).toContain('bluemoon-voluntary-fund.xlsx');
      expect(voluntaryRes.body.length).toBeGreaterThan(0);
    });
  });
});
