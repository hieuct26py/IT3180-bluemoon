const express = require('express');
const request = require('supertest');
const ExcelJS = require('exceljs');
const { UtilityService } = require('../../../src/services/utility.service');
const {
  IUtilityBillRepository,
} = require('../../../src/repositories/interfaces/IUtilityBillRepository');
const {
  PrismaUtilityBillRepository,
} = require('../../../src/repositories/prisma/PrismaUtilityBillRepository');
const { createUtilityController } = require('../../../src/controllers/utility.controller');
const { createUtilityRoutes } = require('../../../src/routes/utility.routes');
const { parseMultipartBuffer } = require('../../../src/lib/multipartParser');
const { errorHandler } = require('../../../src/middlewares/errorHandler');
const { requireRole } = require('../../../src/middlewares/authMiddleware');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');

describe('Utility import (template, preview, commit, multipart parser & routes)', () => {
  const periodId = '11111111-1111-4111-8111-111111111111';
  const apt601Id = '22222222-2222-4222-8222-222222222222';
  const hh601Id = '33333333-3333-4333-8333-333333333333';

  function createMockDeps() {
    return {
      billingPeriodRepository: {
        findById: jest.fn().mockResolvedValue({
          id: periodId,
          code: '2026-12',
          status: 'OPEN',
          dueDate: new Date('2026-12-31'),
        }),
      },
      feeRepository: {
        findActiveByCategory: jest.fn().mockResolvedValue([
          { id: 'ft-elec', code: 'UTILITY_ELECTRICITY', name: 'Tiền điện thu hộ' },
          { id: 'ft-water', code: 'UTILITY_WATER', name: 'Tiền nước thu hộ' },
          { id: 'ft-net', code: 'UTILITY_INTERNET', name: 'Cước Internet thu hộ' },
        ]),
      },
      utilityBillRepository: {
        findApartmentsByCodes: jest.fn().mockResolvedValue([
          {
            id: apt601Id,
            code: '601',
            households: [{ id: hh601Id, householdCode: 'HK-601' }],
          },
        ]),
        findExistingKeysByPeriod: jest.fn().mockResolvedValue([]),
        commitUtilityBillsTransaction: jest.fn().mockResolvedValue({
          utilityBills: [
            { id: 'ub-1', apartmentId: apt601Id, utilityType: 'ELECTRICITY', amount: 350000 },
          ],
          invoices: [{ id: 'inv-1', totalAmount: 350000 }],
        }),
      },
      eventBus: {
        publish: jest.fn().mockResolvedValue({}),
      },
    };
  }

  test('generateTemplate returns valid CSV (with BOM) and XLSX buffers', async () => {
    const service = new UtilityService(createMockDeps());

    const csv = await service.generateTemplate('csv');
    expect(csv.format).toBe('csv');
    expect(csv.buffer.toString('utf8')).toContain(
      'apartmentCode,utilityType,oldIndex,newIndex,amount'
    );

    const xlsx = await service.generateTemplate('xlsx');
    expect(xlsx.format).toBe('xlsx');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsx.buffer);
    expect(wb.worksheets[0].rowCount).toBeGreaterThanOrEqual(4);
  });

  test('previewImport reports row-level errors for unknown apartment, bad utilityType, newIndex < oldIndex, negative amount, and duplicates', async () => {
    const deps = createMockDeps();
    deps.utilityBillRepository.findExistingKeysByPeriod.mockResolvedValueOnce([
      `${apt601Id}:WATER`,
    ]);
    const service = new UtilityService(deps);

    const csvContent = [
      'apartmentCode,utilityType,oldIndex,newIndex,amount',
      '601,ELECTRICITY,100,250,350000', // valid
      '601,ELECTRICITY,250,300,150000', // duplicate in file
      '601,WATER,10,20,100000', // duplicate in DB
      '999,INTERNET,,,200000', // unknown apartment
      '601,GAS,1,2,100000', // invalid utility type
      '601,ELECTRICITY,500,400,100000', // newIndex < oldIndex
      '601,INTERNET,,,-50000', // negative amount
    ].join('\n');

    const preview = await service.previewImport({ billingPeriodId: periodId, csvContent });
    expect(preview.totalRows).toBe(7);
    expect(preview.validCount).toBe(1);
    expect(preview.errorCount).toBe(6);
    expect(preview.errors[0].rowNumber).toBe(3);
    expect(preview.errors[1].messages[0]).toContain('đã tồn tại');
    expect(preview.errors[2].messages[0]).toContain('999');
    expect(preview.errors[3].messages[0]).toContain('GAS');
    expect(preview.errors[4].messages[0]).toContain('lớn hơn hoặc bằng');
    expect(preview.errors[5].messages[0]).toContain('>= 0');
  });

  test('previewImport parses valid XLSX buffer and rejects corrupted Excel buffer', async () => {
    const service = new UtilityService(createMockDeps());

    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('Import');
    sheet.addRow(['apartmentCode', 'utilityType', 'oldIndex', 'newIndex', 'amount']);
    sheet.addRow(['601', 'ELECTRICITY', 100, 200, 250000]);
    const validBuffer = Buffer.from(await wb.xlsx.writeBuffer());

    const preview = await service.previewImport({
      billingPeriodId: periodId,
      uploadedFile: { fileName: 'cuoc.xlsx', buffer: validBuffer },
    });
    expect(preview.validCount).toBe(1);
    expect(preview.validRows[0].amount).toBe(250000);

    await expect(
      service.previewImport({
        billingPeriodId: periodId,
        uploadedFile: { fileName: 'corrupt.xlsx', buffer: Buffer.from('not-an-excel-file') },
      })
    ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_EXCEL_FILE' });
  });

  test('commitImport rejects errors/duplicates unless skipDuplicates=true, commits in transaction and emits event', async () => {
    const deps = createMockDeps();
    const service = new UtilityService(deps);

    deps.utilityBillRepository.findExistingKeysByPeriod.mockResolvedValueOnce([
      `${apt601Id}:WATER`,
    ]);
    await expect(
      service.commitImport(
        {
          billingPeriodId: periodId,
          rows: [
            {
              apartmentCode: '601',
              utilityType: 'ELECTRICITY',
              oldIndex: 10,
              newIndex: 20,
              amount: 350000,
            },
            { apartmentCode: '601', utilityType: 'WATER', oldIndex: 1, newIndex: 5, amount: 50000 },
          ],
          skipDuplicates: false,
        },
        'acc-1'
      )
    ).rejects.toMatchObject({ statusCode: 409, code: 'DUPLICATE_UTILITY_BILL' });

    deps.utilityBillRepository.findExistingKeysByPeriod.mockResolvedValueOnce([
      `${apt601Id}:WATER`,
    ]);
    const committed = await service.commitImport(
      {
        billingPeriodId: periodId,
        rows: [
          {
            apartmentCode: '601',
            utilityType: 'ELECTRICITY',
            oldIndex: 10,
            newIndex: 20,
            amount: 350000,
          },
          { apartmentCode: '601', utilityType: 'WATER', oldIndex: 1, newIndex: 5, amount: 50000 },
        ],
        skipDuplicates: true,
      },
      'acc-1'
    );
    expect(committed.committedCount).toBe(1);
    expect(committed.skippedDuplicates).toBe(1);
    expect(deps.eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.BILLING_PERIOD_PUBLISHED,
      'BillingPeriod',
      expect.objectContaining({ action: 'UTILITY_BILLS_COMMITTED', committedCount: 1 }),
      { entityId: periodId, actorUserId: 'acc-1' }
    );
  });

  test('parseMultipartBuffer extracts fields and uploaded file correctly', () => {
    const boundary = '----BlueMoonBoundary';
    const raw = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="billingPeriodId"',
      '',
      periodId,
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="test.csv"',
      'Content-Type: text/csv',
      '',
      'apartmentCode,utilityType,oldIndex,newIndex,amount\n601,INTERNET,,,220000',
      `--${boundary}--`,
      '',
    ].join('\r\n');

    const parsed = parseMultipartBuffer(
      Buffer.from(raw, 'utf8'),
      `multipart/form-data; boundary=${boundary}`
    );
    expect(parsed.fields.billingPeriodId).toBe(periodId);
    expect(parsed.uploadedFile.fileName).toBe('test.csv');
    expect(parsed.uploadedFile.buffer.toString('utf8')).toContain('601,INTERNET,,,220000');
  });

  test('utility routes enforce RBAC and serve template/preview/commit', async () => {
    const mockService = {
      generateTemplate: jest.fn().mockResolvedValue({
        format: 'csv',
        fileName: 'bluemoon-utility-template.csv',
        contentType: 'text/csv; charset=utf-8',
        buffer: Buffer.from('apartmentCode,utilityType,oldIndex,newIndex,amount'),
      }),
      previewImport: jest.fn().mockResolvedValue({ totalRows: 1, validCount: 1, errorCount: 0 }),
      commitImport: jest.fn().mockResolvedValue({ committedCount: 1 }),
    };

    const buildApp = (role) => {
      const app = express();
      app.use(express.json());
      app.use(
        '/api/utilities',
        createUtilityRoutes({
          utilityController: createUtilityController(mockService),
          authenticate: (req, _res, next) => {
            req.user = { sub: 'u1', role };
            next();
          },
          verifyActiveUser: (_req, _res, next) => next(),
          requireRole,
        })
      );
      app.use(errorHandler);
      return app;
    };

    expect((await request(buildApp('STAFF')).get('/api/utilities/template')).status).toBe(403);

    const accApp = buildApp('ACCOUNTANT');
    const tplRes = await request(accApp).get('/api/utilities/template?format=csv');
    expect(tplRes.status).toBe(200);
    expect(tplRes.headers['content-disposition']).toContain('bluemoon-utility-template.csv');

    const previewRes = await request(accApp)
      .post('/api/utilities/import/preview')
      .field('billingPeriodId', periodId)
      .attach(
        'file',
        Buffer.from('apartmentCode,utilityType,oldIndex,newIndex,amount\n601,INTERNET,,,220000'),
        {
          filename: 'utilities.csv',
          contentType: 'text/csv',
        }
      );
    expect(previewRes.status).toBe(200);

    const commitRes = await request(accApp)
      .post('/api/utilities/import/commit')
      .send({
        billingPeriodId: periodId,
        rows: [{ apartmentCode: '601', utilityType: 'INTERNET', amount: 220000 }],
      });
    expect(commitRes.status).toBe(201);

    const commitZeroRes = await request(accApp)
      .post('/api/utilities/import/commit')
      .send({
        billingPeriodId: periodId,
        rows: [{ apartmentCode: '601', utilityType: 'INTERNET', amount: 0 }],
      });
    expect(commitZeroRes.status).toBe(201);

    const commitNullRes = await request(accApp)
      .post('/api/utilities/import/commit')
      .send({
        billingPeriodId: periodId,
        rows: [{ apartmentCode: '601', utilityType: 'WATER', oldIndex: 45, newIndex: 58, amount: null }],
      });
    expect(commitNullRes.status).toBe(400);
    expect(commitNullRes.body.error.code).toBe('VALIDATION_ERROR');

    const commitBlankRes = await request(accApp)
      .post('/api/utilities/import/commit')
      .send({
        billingPeriodId: periodId,
        rows: [{ apartmentCode: '601', utilityType: 'WATER', amount: '' }],
      });
    expect(commitBlankRes.status).toBe(400);
  });

  test('previewImport flags CSV column count mismatch caused by unquoted thousands comma', async () => {
    const service = new UtilityService(createMockDeps());
    const csvContent = [
      'apartmentCode,utilityType,oldIndex,newIndex,amount',
      '601,ELECTRICITY,45,58,130,000',
    ].join('\n');

    const preview = await service.previewImport({ billingPeriodId: periodId, csvContent });
    expect(preview.validCount).toBe(0);
    expect(preview.errorCount).toBe(1);
    expect(preview.errors[0].messages[0]).toContain('Sai số cột');
  });

  test('IUtilityBillRepository throws and PrismaUtilityBillRepository commits bills with invoice item snapshot', async () => {
    const abstractRepo = new IUtilityBillRepository();
    await expect(abstractRepo.findApartmentsByCodes(['601'])).rejects.toThrow(
      'must be implemented'
    );
    await expect(abstractRepo.findByPeriod(periodId)).rejects.toThrow('must be implemented');
    await expect(abstractRepo.findExistingKeysByPeriod(periodId)).rejects.toThrow(
      'must be implemented'
    );
    await expect(abstractRepo.commitUtilityBillsTransaction({}, [], {})).rejects.toThrow(
      'must be implemented'
    );

    const mockTx = {
      utilityBill: {
        create: jest.fn().mockResolvedValue({ id: 'ub-1', status: 'BILLED', amount: 350000 }),
      },
      invoice: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'inv-1',
          totalAmount: 500000,
          paidAmount: 0,
          status: 'UNPAID',
        }),
        update: jest.fn().mockResolvedValue({ id: 'inv-1', totalAmount: 850000, status: 'UNPAID' }),
        create: jest.fn(),
      },
      invoiceItem: {
        create: jest.fn().mockResolvedValue({ id: 'item-1' }),
      },
    };
    const mockPrisma = {
      $transaction: jest.fn(async (cb) => cb(mockTx)),
    };
    const repo = new PrismaUtilityBillRepository(mockPrisma);

    const res = await repo.commitUtilityBillsTransaction(
      { id: periodId, code: '2026-12', dueDate: new Date('2026-12-31') },
      [
        {
          apartmentId: apt601Id,
          household: { id: hh601Id, householdCode: 'HK-601' },
          utilityType: 'ELECTRICITY',
          oldIndex: 100,
          newIndex: 200,
          amount: 350000,
        },
      ],
      { UTILITY_ELECTRICITY: { id: 'ft-elec', name: 'Tiền điện thu hộ' } }
    );

    expect(res.utilityBills).toHaveLength(1);
    expect(res.invoices).toHaveLength(1);
    expect(mockTx.invoiceItem.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        invoiceId: 'inv-1',
        quantity: 1,
        unitPrice: 350000,
        amount: 350000,
        note: 'Chỉ số: 100 -> 200 (100)',
      }),
    });
    expect(mockTx.invoice.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { totalAmount: 850000, status: 'UNPAID' },
      })
    );
  });
});
