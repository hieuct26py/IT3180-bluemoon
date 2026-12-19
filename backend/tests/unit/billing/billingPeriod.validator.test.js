const {
  billingPeriodIdParamsSchema,
  listBillingPeriodsQuerySchema,
  createBillingPeriodBodySchema,
  generateInvoicesBodySchema,
} = require('../../../src/validators/billingPeriod.validator');
const {
  invoiceIdParamsSchema,
  listInvoicesQuerySchema,
} = require('../../../src/validators/invoice.validator');

describe('billingPeriod & invoice validators', () => {
  const validId = '11111111-1111-4111-8111-111111111111';

  test('validates billingPeriodIdParamsSchema and listBillingPeriodsQuerySchema', () => {
    expect(billingPeriodIdParamsSchema.parse({ id: validId })).toEqual({ id: validId });
    expect(() => billingPeriodIdParamsSchema.parse({ id: 'bad-id' })).toThrow();

    expect(
      listBillingPeriodsQuerySchema.parse({
        page: '',
        limit: '10',
        year: '2026',
        status: 'OPEN',
        search: '  2026-12 ',
      })
    ).toEqual({
      page: 1,
      limit: 10,
      year: 2026,
      status: 'OPEN',
      search: '2026-12',
    });
  });

  test('validates createBillingPeriodBodySchema and generateInvoicesBodySchema', () => {
    const created = createBillingPeriodBodySchema.parse({
      year: 2026,
      month: 12,
      dueDate: '2026-12-31',
    });
    expect(created.year).toBe(2026);
    expect(created.month).toBe(12);
    expect(created.dueDate).toBeInstanceOf(Date);

    expect(() =>
      createBillingPeriodBodySchema.parse({ year: 2026, month: 13, dueDate: '2026-12-31' })
    ).toThrow();

    expect(generateInvoicesBodySchema.parse(undefined)).toEqual({ skipExisting: false });
    expect(generateInvoicesBodySchema.parse({ feeTypeIds: [validId], skipExisting: true })).toEqual(
      {
        feeTypeIds: [validId],
        skipExisting: true,
      }
    );
  });

  test('validates invoiceIdParamsSchema and listInvoicesQuerySchema', () => {
    expect(invoiceIdParamsSchema.parse({ id: validId })).toEqual({ id: validId });
    expect(() => invoiceIdParamsSchema.parse({ id: '123' })).toThrow();

    expect(
      listInvoicesQuerySchema.parse({
        billingPeriodId: validId,
        status: 'PARTIAL',
        category: 'UTILITY',
        search: ' HK-601 ',
      })
    ).toEqual({
      page: 1,
      limit: 20,
      billingPeriodId: validId,
      status: 'PARTIAL',
      category: 'UTILITY',
      search: 'HK-601',
    });
  });
});
