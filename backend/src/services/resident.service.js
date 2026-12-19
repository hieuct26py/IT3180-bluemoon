const { AppError } = require('../middlewares/errorHandler');
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  buildPaginationMeta,
} = require('../lib/pagination');
const { DomainEventBus } = require('../events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../events/eventTypes');
const { PrismaResidentRepository } = require('../repositories/prisma/PrismaResidentRepository');
const { PrismaHouseholdRepository } = require('../repositories/prisma/PrismaHouseholdRepository');

/**
 * Nghiệp vụ quản lý Nhân khẩu & Lịch sử biến động cư trú (FR-09).
 */
class ResidentService {
  constructor({
    residentRepository = new PrismaResidentRepository(),
    householdRepository = new PrismaHouseholdRepository(),
    eventBus = DomainEventBus.getInstance(),
  } = {}) {
    this.residentRepository = residentRepository;
    this.householdRepository = householdRepository;
    this.eventBus = eventBus;
  }

  async listResidents(filters = {}) {
    const safePage = Math.max(1, Number(filters.page) || DEFAULT_PAGE);
    const safeLimit = Math.min(Math.max(1, Number(filters.limit) || DEFAULT_LIMIT), MAX_LIMIT);
    const normalizedSearch =
      filters.search && String(filters.search).trim() ? String(filters.search).trim() : undefined;

    const { items, total } = await this.residentRepository.findMany({
      ...filters,
      search: normalizedSearch,
      page: safePage,
      limit: safeLimit,
      isActive: filters.isActive !== undefined ? filters.isActive : true,
    });

    return {
      items,
      meta: buildPaginationMeta(total, safePage, safeLimit),
    };
  }

  async createResident(payload, actorUserId = null) {
    const household = await this.householdRepository.findById(payload.householdId);
    if (!household || household.status !== 'ACTIVE') {
      throw new AppError(400, 'INVALID_REFERENCE', 'Hộ khẩu không tồn tại hoặc đã chuyển đi.');
    }

    if (payload.cccd) {
      const existingByCccd = await this.residentRepository.findByCccd(payload.cccd);
      if (existingByCccd) {
        throw new AppError(409, 'DUPLICATE_ENTRY', "Dữ liệu 'cccd' đã tồn tại trong hệ thống.");
      }
    }

    const changeType = payload.changeType || 'MOVE_IN';
    const changeDate = payload.changeDate || new Date();
    const note = payload.note ?? null;

    const resident = await this.residentRepository.createWithHistory({
      residentData: {
        householdId: payload.householdId,
        fullName: payload.fullName,
        cccd: payload.cccd ?? null,
        dateOfBirth: payload.dateOfBirth,
        gender: payload.gender,
        phone: payload.phone ?? null,
        relationshipToHead: payload.relationshipToHead,
      },
      historyData: {
        changeType,
        changeDate,
        note,
        recordedById: actorUserId,
      },
    });

    await this.eventBus.publish(
      DOMAIN_EVENTS.RESIDENCY_CHANGED,
      'Resident',
      { changeType },
      { entityId: resident.id, actorUserId }
    );

    return { resident };
  }

  async updateResident(id, payload, actorUserId = null) {
    const existing = await this.residentRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy nhân khẩu yêu cầu.');
    }

    if (!existing.isActive) {
      throw new AppError(409, 'CONFLICT', 'Nhân khẩu đã chuyển đi, không thể cập nhật.');
    }

    if (payload.relationshipToHead !== undefined && existing.isHead) {
      throw new AppError(
        409,
        'CONFLICT',
        'Không thể sửa quan hệ của chủ hộ, cần đổi chủ hộ trước.'
      );
    }

    if (payload.cccd && payload.cccd !== existing.cccd) {
      const duplicated = await this.residentRepository.findByCccd(payload.cccd);
      if (duplicated && duplicated.id !== id) {
        throw new AppError(409, 'DUPLICATE_ENTRY', "Dữ liệu 'cccd' đã tồn tại trong hệ thống.");
      }
    }

    const updateData = {};
    for (const key of [
      'fullName',
      'cccd',
      'dateOfBirth',
      'gender',
      'phone',
      'relationshipToHead',
    ]) {
      if (payload[key] !== undefined) {
        updateData[key] = payload[key];
      }
    }

    const relationshipChanged =
      payload.relationshipToHead !== undefined &&
      payload.relationshipToHead !== existing.relationshipToHead;

    const historyData = relationshipChanged
      ? {
          changeType: 'UPDATE_RELATIONSHIP',
          changeDate: new Date(),
          note: `${existing.relationshipToHead} → ${payload.relationshipToHead}`,
          recordedById: actorUserId,
        }
      : null;

    const resident = await this.residentRepository.updateWithHistory(id, updateData, historyData);

    if (relationshipChanged) {
      await this.eventBus.publish(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'Resident',
        {
          changeType: 'UPDATE_RELATIONSHIP',
          previousRelationship: existing.relationshipToHead,
          newRelationship: payload.relationshipToHead,
        },
        { entityId: resident.id, actorUserId }
      );
    }

    return { resident };
  }

  async deleteResident(id, query = {}, actorUserId = null) {
    const existing = await this.residentRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy nhân khẩu yêu cầu.');
    }

    if (!existing.isActive) {
      throw new AppError(409, 'CONFLICT', 'Nhân khẩu đã chuyển đi trước đó.');
    }

    if (existing.isHead) {
      throw new AppError(409, 'CONFLICT', 'Cần đổi chủ hộ trước khi thực hiện thao tác này.');
    }

    const changeType = query.changeType || 'MOVE_OUT';
    const changeDate = query.changeDate || new Date();
    const note = query.note ?? null;

    const resident = await this.residentRepository.softDeleteWithHistory(id, {
      changeType,
      changeDate,
      note,
      recordedById: actorUserId,
    });

    await this.eventBus.publish(
      DOMAIN_EVENTS.RESIDENCY_CHANGED,
      'Resident',
      { changeType },
      { entityId: resident.id, actorUserId }
    );

    return { resident };
  }

  async listResidentHistory(filters = {}) {
    const safePage = Math.max(1, Number(filters.page) || DEFAULT_PAGE);
    const safeLimit = Math.min(Math.max(1, Number(filters.limit) || DEFAULT_LIMIT), MAX_LIMIT);

    const { items, total } = await this.residentRepository.findHistories({
      ...filters,
      page: safePage,
      limit: safeLimit,
    });

    return {
      items,
      meta: buildPaginationMeta(total, safePage, safeLimit),
    };
  }
}

module.exports = { ResidentService };
