const { AuditLogService } = require('../../../src/services/auditLog.service');
const { listAuditLogsQuerySchema } = require('../../../src/validators/auditLog.validator');
const { createAuditLogController } = require('../../../src/controllers/auditLog.controller');

function createMockDeps() {
  const auditLogRepository = {
    create: jest.fn(),
    findMany: jest.fn(),
  };

  return {
    auditLogRepository,
    service: new AuditLogService({ auditLogRepository }),
  };
}

describe('AuditLogService & Audit Log API', () => {
  const sampleLogs = [
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      action: 'ACCOUNT_STATUS_CHANGED',
      entityType: 'User',
      entityId: '11111111-1111-4111-8111-111111111111',
      detail: { previousStatus: 'ACTIVE', newStatus: 'DISABLED' },
      actor: {
        id: '99999999-9999-4999-8999-999999999999',
        username: 'admin',
        fullName: 'Trưởng Ban Quản Trị',
      },
      createdAt: new Date('2026-12-18T10:00:00.000Z'),
    },
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      action: 'BILLING_PERIOD_PUBLISHED',
      entityType: 'BillingPeriod',
      entityId: '22222222-2222-4222-8222-222222222222',
      detail: { code: '2026-12' },
      actor: null,
      createdAt: new Date('2026-12-18T09:00:00.000Z'),
    },
  ];

  test('listAuditLogs áp dụng phân trang mặc định (page=1, limit=20) và trả về meta chuẩn OpenAPI', async () => {
    const { auditLogRepository, service } = createMockDeps();
    auditLogRepository.findMany.mockResolvedValue({
      items: sampleLogs,
      total: 2,
    });

    const result = await service.listAuditLogs();

    expect(auditLogRepository.findMany).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      actorId: undefined,
      action: undefined,
      entityType: undefined,
      from: undefined,
      to: undefined,
    });
    expect(result.items).toEqual(sampleLogs);
    expect(result.items[1].actor).toBeNull();
    expect(result.meta).toEqual({
      total: 2,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
  });

  test('listAuditLogs chuyển tiếp đầy đủ bộ lọc actorId, action, entityType, khoảng thời gian from/to và chuẩn hóa khoảng trắng', async () => {
    const { auditLogRepository, service } = createMockDeps();
    auditLogRepository.findMany.mockResolvedValue({
      items: [sampleLogs[0]],
      total: 21,
    });

    const actorId = '99999999-9999-4999-8999-999999999999';
    const result = await service.listAuditLogs({
      page: 2,
      limit: 10,
      actorId: `  ${actorId}  `,
      action: '  ACCOUNT_STATUS_CHANGED ',
      entityType: ' User ',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-18T23:59:59.000Z',
    });

    expect(auditLogRepository.findMany).toHaveBeenCalledWith({
      page: 2,
      limit: 10,
      actorId,
      action: 'ACCOUNT_STATUS_CHANGED',
      entityType: 'User',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-18T23:59:59.000Z',
    });
    expect(result.items).toHaveLength(1);
    expect(result.meta).toEqual({
      total: 21,
      page: 2,
      limit: 10,
      totalPages: 3,
    });
  });

  test('listAuditLogs ném 400 VALIDATION_ERROR khi from/to không hợp lệ hoặc to nhỏ hơn from', async () => {
    const { auditLogRepository, service } = createMockDeps();

    await expect(service.listAuditLogs({ from: 'not-a-date' })).rejects.toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });

    await expect(
      service.listAuditLogs({
        from: '2026-12-18T12:00:00.000Z',
        to: '2026-12-18T08:00:00.000Z',
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });

    expect(auditLogRepository.findMany).not.toHaveBeenCalled();
  });

  test('listAuditLogsQuerySchema kiểm tra UUID actorId, ép kiểu page/limit và chặn to < from', () => {
    const valid = listAuditLogsQuerySchema.parse({
      page: '3',
      limit: '15',
      actorId: '99999999-9999-4999-8999-999999999999',
      action: '  PAYMENT_RECORDED  ',
      entityType: '',
      from: '2026-12-01',
      to: '2026-12-18T22:00:00+07:00',
    });

    expect(valid).toEqual({
      page: 3,
      limit: 15,
      actorId: '99999999-9999-4999-8999-999999999999',
      action: 'PAYMENT_RECORDED',
      entityType: undefined,
      from: '2026-12-01',
      to: '2026-12-18T22:00:00+07:00',
    });

    expect(() => listAuditLogsQuerySchema.parse({ actorId: 'invalid-uuid' })).toThrow();
    expect(() => listAuditLogsQuerySchema.parse({ limit: '101' })).toThrow();
    expect(() =>
      listAuditLogsQuerySchema.parse({
        from: '2026-12-18T12:00:00Z',
        to: '2026-12-17T12:00:00Z',
      })
    ).toThrow();
  });

  test('createAuditLogController trả envelope phân trang chuẩn và chuyển tiếp lỗi xuống next', async () => {
    const mockService = {
      listAuditLogs: jest.fn().mockResolvedValue({
        items: sampleLogs,
        meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
      }),
    };
    const controller = createAuditLogController(mockService);

    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    const next = jest.fn();

    await controller.listAuditLogs({ query: { page: 1, limit: 20 } }, res, next);

    expect(mockService.listAuditLogs).toHaveBeenCalledWith({ page: 1, limit: 20 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: sampleLogs,
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
      error: null,
    });
    expect(next).not.toHaveBeenCalled();

    const boom = new Error('Database error');
    mockService.listAuditLogs.mockRejectedValueOnce(boom);
    await controller.listAuditLogs({ query: {} }, res, next);
    expect(next).toHaveBeenCalledWith(boom);
  });
});
