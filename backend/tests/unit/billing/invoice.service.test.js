const { InvoiceService } = require('../../../src/services/invoice.service');
const { IInvoiceRepository } = require('../../../src/repositories/interfaces/IInvoiceRepository');
const {
  PrismaInvoiceRepository,
} = require('../../../src/repositories/prisma/PrismaInvoiceRepository');

describe('InvoiceService & InvoiceRepository', () => {
  const invoiceId = '11111111-1111-4111-8111-111111111111';
  const periodId = '22222222-2222-4222-8222-222222222222';

  test('IInvoiceRepository base methods throw not implemented error', async () => {
    const repo = new IInvoiceRepository();
    await expect(repo.findMany()).rejects.toThrow('must be implemented');
    await expect(repo.findById(invoiceId)).rejects.toThrow('must be implemented');
    await expect(repo.findExistingHouseholdIdsByPeriod(periodId)).rejects.toThrow(
      'must be implemented'
    );
    await expect(repo.findActiveHouseholdsWithApartment()).rejects.toThrow('must be implemented');
    await expect(repo.createInvoicesWithItemsTransaction([])).rejects.toThrow(
      'must be implemented'
    );
  });

  test('PrismaInvoiceRepository builds category/search filters and runs transaction for invoice items', async () => {
    const txCreate = jest.fn().mockResolvedValue({ id: invoiceId, invoiceCode: 'INV-2026-12-HK1' });
    const mockPrisma = {
      invoice: {
        findMany: jest.fn().mockResolvedValue([{ id: invoiceId }]),
        count: jest.fn().mockResolvedValue(1),
        findUnique: jest.fn().mockResolvedValue({ id: invoiceId, items: [] }),
      },
      household: {
        findMany: jest.fn().mockResolvedValue([{ id: 'hh-1', apartment: { areaSqm: 75.5 } }]),
      },
      $transaction: jest.fn(async (fn) => fn({ invoice: { create: txCreate } })),
    };

    const repo = new PrismaInvoiceRepository(mockPrisma);
    const list = await repo.findMany({
      billingPeriodId: periodId,
      status: 'UNPAID',
      category: 'UTILITY',
      search: 'HK-601',
    });
    expect(list.total).toBe(1);
    expect(mockPrisma.invoice.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          billingPeriodId: periodId,
          status: 'UNPAID',
          items: { some: { feeType: { category: 'UTILITY' } } },
          OR: expect.any(Array),
        }),
      })
    );

    const created = await repo.createInvoicesWithItemsTransaction([
      {
        invoiceCode: 'INV-2026-12-HK1',
        billingPeriodId: periodId,
        householdId: 'hh-1',
        totalAmount: 500000,
        dueDate: new Date('2026-12-31'),
        items: [
          {
            feeTypeId: 'f1',
            feeName: 'Phí dịch vụ',
            quantity: 100,
            unitPrice: 5000,
            amount: 500000,
          },
        ],
      },
    ]);
    expect(created).toHaveLength(1);
    expect(txCreate).toHaveBeenCalled();
  });

  test('InvoiceService lists invoices with pagination meta and throws 404 when missing', async () => {
    const mockRepo = {
      findMany: jest.fn().mockResolvedValue({
        items: [{ id: invoiceId, invoiceCode: 'INV-2026-12-HK-601' }],
        total: 15,
      }),
      findById: jest
        .fn()
        .mockResolvedValueOnce({ id: invoiceId, invoiceCode: 'INV-2026-12-HK-601', items: [] })
        .mockResolvedValueOnce(null),
    };

    const service = new InvoiceService({ invoiceRepository: mockRepo });
    const listRes = await service.listInvoices({ page: 1, limit: 10, search: ' HK ' });
    expect(listRes.meta).toEqual({ total: 15, page: 1, limit: 10, totalPages: 2 });

    const detailRes = await service.getInvoiceById(invoiceId);
    expect(detailRes.invoice.id).toBe(invoiceId);

    await expect(service.getInvoiceById(invoiceId)).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
  });
});
