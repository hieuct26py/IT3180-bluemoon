const { IPaymentRepository } = require('../../../src/repositories/interfaces/IPaymentRepository');
const {
  PrismaPaymentRepository,
} = require('../../../src/repositories/prisma/PrismaPaymentRepository');

describe('IPaymentRepository & PrismaPaymentRepository', () => {
  const paymentId = '11111111-1111-4111-8111-111111111111';
  const householdId = '22222222-2222-4222-8222-222222222222';

  test('IPaymentRepository base methods throw not implemented error', async () => {
    const repo = new IPaymentRepository();
    await expect(repo.findMany()).rejects.toThrow('must be implemented');
    await expect(repo.findById(paymentId)).rejects.toThrow('must be implemented');
    await expect(repo.findByIdempotencyKey('key-1')).rejects.toThrow('must be implemented');
    await expect(repo.findByHouseholdId(householdId)).rejects.toThrow('must be implemented');
    await expect(repo.createPayment({})).rejects.toThrow('must be implemented');
    await expect(repo.voidPayment(paymentId, 'Lý do')).rejects.toThrow('must be implemented');
    await expect(repo.runInTransaction(async () => {})).rejects.toThrow('must be implemented');
  });

  test('PrismaPaymentRepository builds filters, creates, voids and runs transactions', async () => {
    const mockPayment = { id: paymentId, receiptCode: 'PT-202612-0001', status: 'COMPLETED' };
    const mockPrisma = {
      payment: {
        findMany: jest.fn().mockResolvedValue([mockPayment]),
        count: jest.fn().mockResolvedValue(1),
        findUnique: jest.fn().mockResolvedValue(mockPayment),
        create: jest.fn().mockResolvedValue(mockPayment),
        update: jest.fn().mockResolvedValue({ ...mockPayment, status: 'VOIDED' }),
      },
      $transaction: jest.fn(async (cb) => cb(mockPrisma)),
    };

    const repo = new PrismaPaymentRepository(mockPrisma);

    const listRes = await repo.findMany({
      page: 2,
      limit: 10,
      householdId,
      status: 'COMPLETED',
      method: 'CASH',
      search: 'PT-2026',
    });
    expect(listRes).toEqual({ items: [mockPayment], total: 1 });
    expect(mockPrisma.payment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        where: expect.objectContaining({
          householdId,
          status: 'COMPLETED',
          method: 'CASH',
          OR: expect.any(Array),
        }),
      })
    );

    await repo.findByIdempotencyKey('idem-123');
    expect(mockPrisma.payment.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { idempotencyKey: 'idem-123' } })
    );

    await repo.findByHouseholdId(householdId, { status: 'COMPLETED' });
    await repo.createPayment({ receiptCode: 'PT-1', amount: 500000 });
    expect(mockPrisma.payment.create).toHaveBeenCalled();

    const voidDate = new Date('2026-12-19T08:00:00Z');
    const voided = await repo.voidPayment(paymentId, 'Thu nhầm số tiền', voidDate);
    expect(voided.status).toBe('VOIDED');
    expect(mockPrisma.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: paymentId },
        data: { status: 'VOIDED', voidReason: 'Thu nhầm số tiền', voidedAt: voidDate },
      })
    );

    const txResult = await repo.runInTransaction(async (tx) =>
      tx.payment.findUnique({ where: { id: paymentId } })
    );
    expect(txResult).toEqual(mockPayment);
  });
});
