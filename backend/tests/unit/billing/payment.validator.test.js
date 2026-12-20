const {
  paymentIdParamsSchema,
  listPaymentsQuerySchema,
  householdPaymentHistoryQuerySchema,
  createPaymentBodySchema,
  voidPaymentBodySchema,
} = require('../../../src/validators/payment.validator');

describe('payment.validator', () => {
  const validId = '11111111-1111-4111-8111-111111111111';
  const validId2 = '22222222-2222-4222-8222-222222222222';

  test('validates paymentIdParamsSchema and query schemas', () => {
    expect(paymentIdParamsSchema.parse({ id: validId })).toEqual({ id: validId });
    expect(() => paymentIdParamsSchema.parse({ id: 'bad' })).toThrow();

    expect(
      listPaymentsQuerySchema.parse({
        page: '',
        limit: '15',
        status: 'COMPLETED',
        method: 'BANK_TRANSFER',
        search: ' PT-2026 ',
      })
    ).toEqual({
      page: 1,
      limit: 15,
      status: 'COMPLETED',
      method: 'BANK_TRANSFER',
      search: 'PT-2026',
    });

    expect(householdPaymentHistoryQuerySchema.parse({ status: 'VOIDED' })).toEqual({
      page: 1,
      limit: 20,
      status: 'VOIDED',
    });
  });

  test('enforces XOR between invoiceId and feeTypeId on createPaymentBodySchema', () => {
    const invoicePayment = createPaymentBodySchema.parse({
      householdId: validId,
      invoiceId: validId2,
      payerName: '  Nguyễn Văn An ',
      amount: 500000,
    });
    expect(invoicePayment).toMatchObject({
      householdId: validId,
      invoiceId: validId2,
      payerName: 'Nguyễn Văn An',
      amount: 500000,
      method: 'CASH',
    });

    const voluntaryPayment = createPaymentBodySchema.parse({
      householdId: validId,
      feeTypeId: validId2,
      payerName: 'Trần Thị Bình',
      amount: 200000,
      method: 'BANK_TRANSFER',
    });
    expect(voluntaryPayment.feeTypeId).toBe(validId2);

    // Neither invoiceId nor feeTypeId
    expect(() =>
      createPaymentBodySchema.parse({
        householdId: validId,
        payerName: 'Nguyễn Văn An',
        amount: 100000,
      })
    ).toThrow();

    // Both invoiceId and feeTypeId
    expect(() =>
      createPaymentBodySchema.parse({
        householdId: validId,
        invoiceId: validId2,
        feeTypeId: validId2,
        payerName: 'Nguyễn Văn An',
        amount: 100000,
      })
    ).toThrow();

    // Zero or negative amount
    expect(() =>
      createPaymentBodySchema.parse({
        householdId: validId,
        invoiceId: validId2,
        payerName: 'Nguyễn Văn An',
        amount: 0,
      })
    ).toThrow();
  });

  test('validates voidPaymentBodySchema requires non-empty voidReason', () => {
    expect(voidPaymentBodySchema.parse({ voidReason: '  Nhập nhầm số tiền  ' })).toEqual({
      voidReason: 'Nhập nhầm số tiền',
    });
    expect(() => voidPaymentBodySchema.parse({ voidReason: '' })).toThrow();
    expect(() => voidPaymentBodySchema.parse({ voidReason: 'ab' })).toThrow();
  });
});
