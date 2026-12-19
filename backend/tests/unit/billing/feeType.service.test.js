const { FeeTypeService } = require('../../../src/services/feeType.service');
const { IFeeRepository } = require('../../../src/repositories/interfaces/IFeeRepository');
const { PrismaFeeRepository } = require('../../../src/repositories/prisma/PrismaFeeRepository');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');

describe('FeeTypeService & FeeRepository', () => {
  const feeId = '11111111-1111-4111-8111-111111111111';

  function createMockDeps() {
    return {
      feeRepository: {
        findMany: jest.fn(),
        findById: jest.fn(),
        findByCode: jest.fn(),
        findActiveByCategory: jest.fn(),
        findByIds: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        softDelete: jest.fn(),
      },
      eventBus: {
        publish: jest.fn().mockResolvedValue({}),
      },
    };
  }

  test('IFeeRepository base methods throw not implemented error', async () => {
    const repo = new IFeeRepository();
    await expect(repo.findMany()).rejects.toThrow('must be implemented');
    await expect(repo.findById(feeId)).rejects.toThrow('must be implemented');
    await expect(repo.findByCode('SERVICE_FEE')).rejects.toThrow('must be implemented');
    await expect(repo.findActiveByCategory('MANDATORY')).rejects.toThrow('must be implemented');
    await expect(repo.findByIds([feeId])).rejects.toThrow('must be implemented');
    await expect(repo.create({})).rejects.toThrow('must be implemented');
    await expect(repo.update(feeId, {})).rejects.toThrow('must be implemented');
    await expect(repo.softDelete(feeId)).rejects.toThrow('must be implemented');
  });

  test('PrismaFeeRepository builds filters and delegates CRUD to PrismaClient', async () => {
    const mockPrisma = {
      feeType: {
        findMany: jest.fn().mockResolvedValue([{ id: feeId, code: 'SERVICE_FEE' }]),
        count: jest.fn().mockResolvedValue(1),
        findUnique: jest.fn().mockResolvedValue({ id: feeId, code: 'SERVICE_FEE' }),
        create: jest.fn().mockResolvedValue({ id: feeId, code: 'SERVICE_FEE' }),
        update: jest.fn().mockResolvedValue({ id: feeId, isActive: false }),
      },
    };

    const repo = new PrismaFeeRepository(mockPrisma);
    const result = await repo.findMany({
      page: 2,
      limit: 5,
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      isActive: true,
      search: 'dịch vụ',
    });

    expect(result).toEqual({ items: [{ id: feeId, code: 'SERVICE_FEE' }], total: 1 });
    expect(mockPrisma.feeType.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 5,
        take: 5,
        where: expect.objectContaining({
          category: 'MANDATORY',
          calculationMethod: 'BY_AREA',
          isActive: true,
          OR: expect.any(Array),
        }),
      })
    );

    await repo.findActiveByCategory('MANDATORY');
    expect(mockPrisma.feeType.findMany).toHaveBeenLastCalledWith({
      where: { category: 'MANDATORY', isActive: true },
      orderBy: [{ createdAt: 'asc' }],
    });

    await repo.softDelete(feeId);
    expect(mockPrisma.feeType.update).toHaveBeenCalledWith({
      where: { id: feeId },
      data: { isActive: false },
    });
  });

  test('createFeeType validates duplicate code, price ranges, and publishes FEE_PRICE_UPDATED', async () => {
    const deps = createMockDeps();
    const service = new FeeTypeService(deps);

    deps.feeRepository.findByCode.mockResolvedValueOnce({ id: feeId, code: 'SERVICE_FEE' });
    await expect(
      service.createFeeType({
        code: 'SERVICE_FEE',
        name: 'Phí dịch vụ',
        category: 'MANDATORY',
        calculationMethod: 'BY_AREA',
        unitPrice: 5000,
      })
    ).rejects.toMatchObject({ statusCode: 409, code: 'DUPLICATE_ENTRY' });

    deps.feeRepository.findByCode.mockResolvedValueOnce(null);
    await expect(
      service.createFeeType({
        code: 'SERVICE_FEE',
        name: 'Phí dịch vụ',
        category: 'MANDATORY',
        calculationMethod: 'BY_AREA',
        unitPrice: 1000,
      })
    ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_SERVICE_FEE_RANGE' });

    deps.feeRepository.findByCode.mockResolvedValueOnce(null);
    deps.feeRepository.create.mockResolvedValueOnce({
      id: feeId,
      code: 'SERVICE_FEE',
      name: 'Phí dịch vụ',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 6000,
      isActive: true,
    });

    const created = await service.createFeeType(
      {
        code: 'service_fee',
        name: 'Phí dịch vụ',
        category: 'MANDATORY',
        calculationMethod: 'BY_AREA',
        unitPrice: 6000,
      },
      'admin-1'
    );

    expect(created.feeType.unitPrice).toBe(6000);
    expect(deps.eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.FEE_PRICE_UPDATED,
      'FeeType',
      expect.objectContaining({ action: 'FEE_TYPE_CREATED', newUnitPrice: 6000 }),
      { entityId: feeId, actorUserId: 'admin-1' }
    );
  });

  test('updateFeeType publishes AuditLog event when unitPrice changes and validates range', async () => {
    const deps = createMockDeps();
    const service = new FeeTypeService(deps);

    deps.feeRepository.findById.mockResolvedValueOnce(null);
    await expect(service.updateFeeType(feeId, { unitPrice: 7500 })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });

    deps.feeRepository.findById.mockResolvedValueOnce({
      id: feeId,
      code: 'MANAGEMENT_FEE',
      name: 'Phí quản lý',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 7000,
      isActive: true,
    });

    await expect(service.updateFeeType(feeId, { unitPrice: 5000 })).rejects.toMatchObject({
      statusCode: 400,
      code: 'INVALID_MANAGEMENT_FEE_RANGE',
    });

    deps.feeRepository.findById.mockResolvedValueOnce({
      id: feeId,
      code: 'MANAGEMENT_FEE',
      name: 'Phí quản lý',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 7000,
      isActive: true,
    });
    deps.feeRepository.update.mockResolvedValueOnce({
      id: feeId,
      code: 'MANAGEMENT_FEE',
      name: 'Phí quản lý',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 8000,
      isActive: true,
    });

    const updated = await service.updateFeeType(feeId, { unitPrice: 8000 }, 'acc-1');
    expect(updated.feeType.unitPrice).toBe(8000);
    expect(deps.eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.FEE_PRICE_UPDATED,
      'FeeType',
      expect.objectContaining({
        action: 'FEE_PRICE_UPDATED',
        previousUnitPrice: 7000,
        newUnitPrice: 8000,
      }),
      { entityId: feeId, actorUserId: 'acc-1' }
    );
  });

  test('deleteFeeType soft-deactivates active fee type and voluntary campaigns filter/create correctly', async () => {
    const deps = createMockDeps();
    const service = new FeeTypeService(deps);

    deps.feeRepository.findById.mockResolvedValueOnce({
      id: feeId,
      code: 'OLD_FEE',
      name: 'Phí cũ',
      isActive: true,
    });
    deps.feeRepository.softDelete.mockResolvedValueOnce({
      id: feeId,
      code: 'OLD_FEE',
      name: 'Phí cũ',
      isActive: false,
    });

    const deleted = await service.deleteFeeType(feeId, 'admin-1');
    expect(deleted.feeType.isActive).toBe(false);
    expect(deps.eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.FEE_PRICE_UPDATED,
      'FeeType',
      expect.objectContaining({ action: 'FEE_TYPE_DEACTIVATED' }),
      { entityId: feeId, actorUserId: 'admin-1' }
    );

    deps.feeRepository.findMany.mockResolvedValueOnce({
      items: [{ id: feeId, code: 'QUY_NGUOI_NGHEO', category: 'VOLUNTARY' }],
      total: 1,
    });
    const listRes = await service.listVoluntaryCampaigns({ page: 1, limit: 10 });
    expect(deps.feeRepository.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'VOLUNTARY', calculationMethod: 'VOLUNTARY' })
    );
    expect(listRes.meta.total).toBe(1);

    deps.feeRepository.findByCode.mockResolvedValueOnce(null);
    deps.feeRepository.create.mockResolvedValueOnce({
      id: feeId,
      code: 'QUY_TRE_THO',
      name: 'Quỹ vì trẻ thơ',
      category: 'VOLUNTARY',
      calculationMethod: 'VOLUNTARY',
      unitPrice: 0,
      unit: 'VND',
      isActive: true,
    });

    const createdCampaign = await service.createVoluntaryCampaign(
      { code: 'quy_tre_tho', name: 'Quỹ vì trẻ thơ' },
      'acc-1'
    );
    expect(createdCampaign.campaign.category).toBe('VOLUNTARY');
    expect(deps.eventBus.publish).toHaveBeenLastCalledWith(
      DOMAIN_EVENTS.FEE_PRICE_UPDATED,
      'FeeType',
      expect.objectContaining({ action: 'VOLUNTARY_CAMPAIGN_CREATED', code: 'QUY_TRE_THO' }),
      { entityId: feeId, actorUserId: 'acc-1' }
    );
  });
});
