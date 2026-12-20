const express = require('express');
const request = require('supertest');
const ExcelJS = require('exceljs');
const {
  authorityExportQuerySchema,
} = require('../../../src/validators/temporaryResidence.validator');
const {
  TemporaryResidenceService,
  buildAuthorityCsv,
  buildAuthorityXlsxBuffer,
} = require('../../../src/services/temporaryResidence.service');
const {
  createTemporaryResidenceController,
} = require('../../../src/controllers/temporaryResidence.controller');
const { createAuthorityExportRoutes } = require('../../../src/routes/authorityExport.routes');
const { errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');

describe('Authority Export (FR-11 — GET /api/residents/authority-export)', () => {
  const sampleExport = {
    generatedAt: '2026-12-20T00:00:00.000Z',
    households: [
      {
        id: 'hh-1',
        householdCode: 'HK-601',
        apartment: { id: 'apt-1', code: '601', floor: 6, areaSqm: 75.5 },
        residents: [
          {
            id: 'r-1',
            fullName: 'Nguyễn "An"',
            cccd: '001090000001',
            dateOfBirth: '1990-05-15T00:00:00.000Z',
            gender: 'MALE',
            relationshipToHead: 'Chủ hộ',
            residencyStatus: 'PERMANENT',
          },
        ],
      },
    ],
    temporaryResidences: [
      {
        id: 'tr-1',
        type: 'TEMPORARY_ABSENCE',
        startDate: '2026-12-01T00:00:00.000Z',
        endDate: '2026-12-30T00:00:00.000Z',
        address: 'Đà Nẵng',
        reason: 'Công tác',
        resident: {
          id: 'r-1',
          fullName: 'Nguyễn "An"',
          cccd: '001090000001',
          householdCode: 'HK-601',
          apartmentCode: '601',
        },
      },
    ],
  };

  describe('authorityExportQuerySchema', () => {
    test('defaults format to json and rejects MOVED_OUT residencyStatus or invalid format', () => {
      expect(authorityExportQuerySchema.parse({})).toEqual({
        format: 'json',
        floor: undefined,
        householdId: undefined,
        residencyStatus: undefined,
      });
      expect(() => authorityExportQuerySchema.parse({ format: 'pdf' })).toThrow();
      expect(() => authorityExportQuerySchema.parse({ residencyStatus: 'MOVED_OUT' })).toThrow();
    });
  });

  describe('CSV & XLSX builders', () => {
    test('buildAuthorityCsv prefixes UTF-8 BOM and properly escapes quotes', () => {
      const csv = buildAuthorityCsv(sampleExport);
      expect(csv.startsWith('\uFEFF')).toBe(true);
      expect(csv).toContain('"HK-601","601","Nguyễn ""An"""');
      expect(csv).toContain('"PERMANENT"');
    });

    test('buildAuthorityXlsxBuffer produces a valid workbook with 2 sheets', async () => {
      const buffer = await buildAuthorityXlsxBuffer(sampleExport);
      expect(Buffer.isBuffer(buffer)).toBe(true);
      expect(buffer.length).toBeGreaterThan(0);

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      expect(workbook.worksheets.map((ws) => ws.name)).toEqual([
        'Danh sách cư dân',
        'Tạm trú - Tạm vắng',
      ]);
      expect(workbook.getWorksheet('Danh sách cư dân').rowCount).toBe(2);
      expect(workbook.getWorksheet('Tạm trú - Tạm vắng').rowCount).toBe(2);
    });
  });

  describe('GET /api/residents/authority-export RBAC & formats', () => {
    function buildApp(role) {
      const service = new TemporaryResidenceService({
        temporaryResidenceRepository: {
          findAuthorityExportData: jest.fn().mockResolvedValue({
            households: sampleExport.households,
            temporaryResidences: sampleExport.temporaryResidences,
          }),
        },
        residentLookup: { findById: jest.fn() },
        eventBus: { publish: jest.fn() },
      });

      const app = express();
      app.use(
        '/api/residents/authority-export',
        createAuthorityExportRoutes({
          controller: createTemporaryResidenceController(service),
          authenticate: (req, _res, next) => {
            req.user = { sub: 'actor-1', role };
            next();
          },
          verifyActiveUser: (_req, _res, next) => next(),
          requireRole,
        })
      );
      app.use(errorHandler);
      return app;
    }

    test('forbids ACCOUNTANT (403) and returns JSON, CSV and XLSX for STAFF/ADMIN', async () => {
      expect(
        (await request(buildApp('ACCOUNTANT')).get('/api/residents/authority-export')).status
      ).toBe(403);

      const staffApp = buildApp('STAFF');
      const jsonRes = await request(staffApp).get('/api/residents/authority-export?format=json');
      expect(jsonRes.status).toBe(200);
      expect(jsonRes.body.data.households).toHaveLength(1);
      expect(jsonRes.body.data.temporaryResidences).toHaveLength(1);

      const csvRes = await request(staffApp).get('/api/residents/authority-export?format=csv');
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.headers['content-disposition']).toContain('du-lieu-cu-tru.csv');

      const xlsxRes = await request(staffApp)
        .get('/api/residents/authority-export?format=xlsx')
        .buffer(true)
        .parse((res, cb) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => cb(null, Buffer.concat(chunks)));
        });
      expect(xlsxRes.status).toBe(200);
      expect(xlsxRes.headers['content-type']).toContain(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      expect(xlsxRes.headers['content-disposition']).toContain('du-lieu-cu-tru.xlsx');
      expect(xlsxRes.body.length).toBeGreaterThan(0);
    });
  });
});
