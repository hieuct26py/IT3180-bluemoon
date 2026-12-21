const ExcelJS = require('exceljs');
const { AppError } = require('../middlewares/errorHandler');
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  buildPaginationMeta,
} = require('../lib/pagination');
const { PrismaService } = require('../lib/prisma');
const { DomainEventBus } = require('../events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../events/eventTypes');
const {
  PrismaTemporaryResidenceRepository,
} = require('../repositories/prisma/PrismaTemporaryResidenceRepository');

const RESIDENCY_BY_TYPE = Object.freeze({
  TEMPORARY_RESIDENCE: 'TEMPORARY_RESIDENT',
  TEMPORARY_ABSENCE: 'TEMPORARY_ABSENT',
});

function createDefaultResidentLookup() {
  return {
    findById: (id) =>
      PrismaService.getInstance().resident.findUnique({
        where: { id },
        select: { id: true, isActive: true, residencyStatus: true },
      }),
  };
}

function formatDateCell(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function escapeCsvCell(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

/**
 * Xuất chuỗi CSV UTF-8 BOM từ dữ liệu trích xuất cho cơ quan chức năng.
 */
function buildAuthorityCsv(data) {
  const header = ['Mã hộ', 'Căn hộ', 'Họ tên', 'CCCD', 'Ngày sinh', 'Quan hệ', 'Tình trạng cư trú'];
  const rows = (data.households || []).flatMap((household) =>
    (household.residents || []).map((resident) => [
      household.householdCode,
      household.apartment?.code ?? '',
      resident.fullName,
      resident.cccd ?? '',
      formatDateCell(resident.dateOfBirth),
      resident.relationshipToHead,
      resident.residencyStatus,
    ])
  );

  return `\uFEFF${[header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')}`;
}

/**
 * Xuất file Excel (.xlsx) gồm 2 sheet: Danh sách cư dân & Tạm trú - Tạm vắng.
 */
async function buildAuthorityXlsxBuffer(data) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'BlueMoon Apartment Management';
  workbook.created = new Date();

  const residentsSheet = workbook.addWorksheet('Danh sách cư dân');
  residentsSheet.columns = [
    { header: 'Mã hộ', key: 'householdCode', width: 16 },
    { header: 'Căn hộ', key: 'apartmentCode', width: 12 },
    { header: 'Tầng', key: 'floor', width: 8 },
    { header: 'Họ tên', key: 'fullName', width: 26 },
    { header: 'CCCD', key: 'cccd', width: 16 },
    { header: 'Ngày sinh', key: 'dateOfBirth', width: 14 },
    { header: 'Giới tính', key: 'gender', width: 12 },
    { header: 'Quan hệ', key: 'relationshipToHead', width: 16 },
    { header: 'Tình trạng cư trú', key: 'residencyStatus', width: 22 },
  ];
  residentsSheet.getRow(1).font = { bold: true };

  for (const household of data.households || []) {
    for (const resident of household.residents || []) {
      residentsSheet.addRow({
        householdCode: household.householdCode,
        apartmentCode: household.apartment?.code ?? '',
        floor: household.apartment?.floor ?? '',
        fullName: resident.fullName,
        cccd: resident.cccd ?? '',
        dateOfBirth: formatDateCell(resident.dateOfBirth),
        gender: resident.gender,
        relationshipToHead: resident.relationshipToHead,
        residencyStatus: resident.residencyStatus,
      });
    }
  }

  const tempSheet = workbook.addWorksheet('Tạm trú - Tạm vắng');
  tempSheet.columns = [
    { header: 'Họ tên', key: 'fullName', width: 26 },
    { header: 'CCCD', key: 'cccd', width: 16 },
    { header: 'Mã hộ', key: 'householdCode', width: 16 },
    { header: 'Căn hộ', key: 'apartmentCode', width: 12 },
    { header: 'Loại khai báo', key: 'type', width: 22 },
    { header: 'Từ ngày', key: 'startDate', width: 14 },
    { header: 'Đến ngày', key: 'endDate', width: 14 },
    { header: 'Địa chỉ', key: 'address', width: 32 },
    { header: 'Lý do', key: 'reason', width: 30 },
  ];
  tempSheet.getRow(1).font = { bold: true };

  for (const record of data.temporaryResidences || []) {
    tempSheet.addRow({
      fullName: record.resident?.fullName ?? '',
      cccd: record.resident?.cccd ?? '',
      householdCode: record.resident?.householdCode ?? '',
      apartmentCode: record.resident?.apartmentCode ?? '',
      type: record.type,
      startDate: formatDateCell(record.startDate),
      endDate: formatDateCell(record.endDate),
      address: record.address,
      reason: record.reason,
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Nghiệp vụ quản lý Tạm trú/Tạm vắng (FR-10) & Xuất dữ liệu CQCN (FR-11).
 */
class TemporaryResidenceService {
  constructor({
    temporaryResidenceRepository = new PrismaTemporaryResidenceRepository(),
    residentLookup = createDefaultResidentLookup(),
    eventBus = DomainEventBus.getInstance(),
  } = {}) {
    this.temporaryResidenceRepository = temporaryResidenceRepository;
    this.residentLookup = residentLookup;
    this.eventBus = eventBus;
  }

  async listTemporaryResidences(filters = {}) {
    const safePage = Math.max(1, Number(filters.page) || DEFAULT_PAGE);
    const safeLimit = Math.min(Math.max(1, Number(filters.limit) || DEFAULT_LIMIT), MAX_LIMIT);
    const normalizedSearch =
      filters.search && String(filters.search).trim() ? String(filters.search).trim() : undefined;

    const { items, total } = await this.temporaryResidenceRepository.findMany({
      ...filters,
      search: normalizedSearch,
      page: safePage,
      limit: safeLimit,
    });

    return {
      items,
      meta: buildPaginationMeta(total, safePage, safeLimit),
    };
  }

  async createTemporaryResidence(payload, actorUserId = null) {
    const resident = await this.residentLookup.findById(payload.residentId);
    if (!resident || !resident.isActive) {
      throw new AppError(400, 'INVALID_REFERENCE', 'Nhân khẩu không tồn tại hoặc đã chuyển đi.');
    }

    const activeRecord = await this.temporaryResidenceRepository.findActiveByResidentId(
      payload.residentId
    );
    if (activeRecord) {
      throw new AppError(409, 'CONFLICT', 'Nhân khẩu đang có khai báo còn hiệu lực.');
    }

    const temporaryResidence = await this.temporaryResidenceRepository.createWithResidentSync({
      residentId: payload.residentId,
      type: payload.type,
      startDate: payload.startDate,
      endDate: payload.endDate ?? null,
      address: payload.address,
      reason: payload.reason,
      residencyStatus: RESIDENCY_BY_TYPE[payload.type],
    });

    await this.eventBus.publish(
      DOMAIN_EVENTS.RESIDENCY_CHANGED,
      'TemporaryResidence',
      {
        action: 'TEMPORARY_RESIDENCE_CREATED',
        type: payload.type,
        residentId: payload.residentId,
      },
      { entityId: temporaryResidence.id, actorUserId }
    );

    return { temporaryResidence };
  }

  async updateTemporaryResidence(id, payload, actorUserId = null) {
    const existing = await this.temporaryResidenceRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy khai báo tạm trú/tạm vắng.');
    }

    if (existing.status !== 'ACTIVE') {
      throw new AppError(409, 'CONFLICT', 'Khai báo đã kết thúc, không thể cập nhật.');
    }

    if (
      payload.endDate !== undefined &&
      payload.endDate !== null &&
      new Date(payload.endDate).getTime() < new Date(existing.startDate).getTime()
    ) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Ngày kết thúc không được trước ngày bắt đầu.');
    }

    const updateData = {};
    for (const key of ['endDate', 'address', 'reason', 'status']) {
      if (payload[key] !== undefined) {
        updateData[key] = payload[key];
      }
    }

    // Theo đặc tả FR-10: chỉ hoàn nguyên PERMANENT khi kết thúc TEMPORARY_ABSENCE
    const residentSync =
      payload.status && existing.type === 'TEMPORARY_ABSENCE'
        ? { residentId: existing.residentId, residencyStatus: 'PERMANENT' }
        : null;

    const temporaryResidence = await this.temporaryResidenceRepository.updateWithResidentSync(
      id,
      updateData,
      residentSync
    );

    if (payload.status && payload.status !== existing.status) {
      await this.eventBus.publish(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'TemporaryResidence',
        {
          action: 'TEMPORARY_RESIDENCE_UPDATED',
          type: existing.type,
          previousStatus: existing.status,
          newStatus: temporaryResidence.status,
        },
        { entityId: temporaryResidence.id, actorUserId }
      );
    }

    return { temporaryResidence };
  }

  async getAuthorityExport(filters = {}) {
    const { households, temporaryResidences } =
      await this.temporaryResidenceRepository.findAuthorityExportData({
        floor: filters.floor,
        householdId: filters.householdId,
        residencyStatus: filters.residencyStatus,
      });

    return {
      generatedAt: new Date().toISOString(),
      households,
      temporaryResidences,
    };
  }
}

module.exports = {
  TemporaryResidenceService,
  RESIDENCY_BY_TYPE,
  buildAuthorityCsv,
  buildAuthorityXlsxBuffer,
};
