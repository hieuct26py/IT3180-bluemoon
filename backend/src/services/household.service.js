const { AppError } = require('../middlewares/errorHandler');
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  buildPaginationMeta,
} = require('../lib/pagination');
const { DomainEventBus } = require('../events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../events/eventTypes');
const { PrismaHouseholdRepository } = require('../repositories/prisma/PrismaHouseholdRepository');
const { PrismaApartmentRepository } = require('../repositories/prisma/PrismaApartmentRepository');

/**
 * Nghiệp vụ quản lý Hộ khẩu (FR-06): CRUD hộ khẩu và đồng bộ trạng thái căn hộ.
 */
class HouseholdService {
  constructor({
    householdRepository = new PrismaHouseholdRepository(),
    apartmentRepository = new PrismaApartmentRepository(),
    eventBus = DomainEventBus.getInstance(),
  } = {}) {
    this.householdRepository = householdRepository;
    this.apartmentRepository = apartmentRepository;
    this.eventBus = eventBus;
  }

  async listHouseholds(filters = {}) {
    const safePage = Math.max(1, Number(filters.page) || DEFAULT_PAGE);
    const safeLimit = Math.min(Math.max(1, Number(filters.limit) || DEFAULT_LIMIT), MAX_LIMIT);
    const normalizedSearch =
      filters.search && String(filters.search).trim() ? String(filters.search).trim() : undefined;

    const { items, total } = await this.householdRepository.findMany({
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

  async getHouseholdById(id) {
    const household = await this.householdRepository.findById(id, { includeDetails: true });
    if (!household) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy hộ khẩu yêu cầu.');
    }

    return { household };
  }

  async createHousehold(payload, actorUserId = null) {
    const normalizedCode = String(payload.householdCode).trim().toUpperCase();
    const existingByCode = await this.householdRepository.findByCode(normalizedCode);

    if (existingByCode) {
      throw new AppError(
        409,
        'DUPLICATE_ENTRY',
        `Mã hộ khẩu '${normalizedCode}' đã tồn tại trong hệ thống.`
      );
    }

    const apartment = await this.apartmentRepository.findById(payload.apartmentId);
    if (!apartment) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy căn hộ tương ứng.');
    }

    const household = await this.householdRepository.createWithApartmentSync({
      ...payload,
      householdCode: normalizedCode,
      recordedById: actorUserId,
    });

    await this.eventBus.publish(
      DOMAIN_EVENTS.RESIDENCY_CHANGED,
      'Household',
      {
        action: 'HOUSEHOLD_CREATED',
        householdCode: household.householdCode,
        apartmentId: household.apartmentId,
        status: household.status,
        hasHeadResident: Boolean(payload.headResident),
      },
      { entityId: household.id, actorUserId }
    );

    return { household };
  }

  async updateHousehold(id, payload, actorUserId = null) {
    const existing = await this.householdRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy hộ khẩu yêu cầu.');
    }

    if (existing.status === 'MOVED_OUT') {
      throw new AppError(409, 'HOUSEHOLD_MOVED_OUT', 'Hộ khẩu đã chuyển đi, không thể chỉnh sửa.');
    }

    const updateData = {};

    if (payload.householdCode !== undefined) {
      const normalizedCode = String(payload.householdCode).trim().toUpperCase();
      if (normalizedCode !== existing.householdCode) {
        const duplicated = await this.householdRepository.findByCode(normalizedCode);
        if (duplicated && duplicated.id !== id) {
          throw new AppError(
            409,
            'DUPLICATE_ENTRY',
            `Mã hộ khẩu '${normalizedCode}' đã tồn tại trong hệ thống.`
          );
        }
      }
      updateData.householdCode = normalizedCode;
    }

    if (payload.apartmentId !== undefined && payload.apartmentId !== existing.apartmentId) {
      const targetApartment = await this.apartmentRepository.findById(payload.apartmentId);
      if (!targetApartment) {
        throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy căn hộ tương ứng.');
      }
      updateData.apartmentId = payload.apartmentId;
    }

    if (payload.moveInDate !== undefined) {
      updateData.moveInDate = payload.moveInDate;
    }

    if (payload.status !== undefined) {
      updateData.status = payload.status;
      if (
        payload.status === 'MOVED_OUT' &&
        payload.moveOutDate === undefined &&
        !existing.moveOutDate
      ) {
        updateData.moveOutDate = new Date();
      } else if (payload.status === 'ACTIVE' && payload.moveOutDate === undefined) {
        updateData.moveOutDate = null;
      }
    }

    if (payload.moveOutDate !== undefined) {
      updateData.moveOutDate = payload.moveOutDate;
    }

    const effectiveMoveInDate = updateData.moveInDate ?? existing.moveInDate;
    const effectiveMoveOutDate =
      updateData.moveOutDate !== undefined ? updateData.moveOutDate : existing.moveOutDate;

    if (
      effectiveMoveOutDate &&
      effectiveMoveInDate &&
      new Date(effectiveMoveOutDate).getTime() < new Date(effectiveMoveInDate).getTime()
    ) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Ngày chuyển đi không được trước ngày chuyển đến.'
      );
    }

    const household = await this.householdRepository.updateWithApartmentSync(
      id,
      updateData,
      existing,
      { recordedById: actorUserId }
    );

    if (existing.status !== household.status || existing.apartmentId !== household.apartmentId) {
      await this.eventBus.publish(
        DOMAIN_EVENTS.RESIDENCY_CHANGED,
        'Household',
        {
          action: 'HOUSEHOLD_UPDATED',
          householdCode: household.householdCode,
          previousStatus: existing.status,
          newStatus: household.status,
          previousApartmentId: existing.apartmentId,
          newApartmentId: household.apartmentId,
        },
        { entityId: household.id, actorUserId }
      );
    }

    return { household };
  }

  async splitHousehold(sourceHouseholdId, payload, actorUserId = null) {
    const source = await this.householdRepository.findById(sourceHouseholdId, {
      includeDetails: true,
    });
    if (!source) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy hộ khẩu yêu cầu.');
    }

    if (source.status !== 'ACTIVE') {
      throw new AppError(409, 'CONFLICT', 'Hộ đã chuyển đi, không thể tách.');
    }

    const activeMemberIds = (source.residents || [])
      .filter((resident) => resident.isActive)
      .map((resident) => resident.id);

    const allBelongToSource = payload.residentIds.every((id) => activeMemberIds.includes(id));
    if (!allBelongToSource) {
      throw new AppError(
        400,
        'INVALID_REFERENCE',
        'Có nhân khẩu không thuộc hộ này hoặc đã chuyển đi.'
      );
    }

    if (source.headResidentId && payload.residentIds.includes(source.headResidentId)) {
      throw new AppError(409, 'CONFLICT', 'Cần đổi chủ hộ trước khi tách chủ hộ hiện tại.');
    }

    const targetApartment = await this.apartmentRepository.findById(payload.apartmentId);
    if (!targetApartment) {
      throw new AppError(400, 'INVALID_REFERENCE', 'Căn hộ không tồn tại.');
    }

    const normalizedCode = String(payload.householdCode).trim().toUpperCase();
    const existingByCode = await this.householdRepository.findByCode(normalizedCode);
    if (existingByCode) {
      throw new AppError(
        409,
        'DUPLICATE_ENTRY',
        `Mã hộ khẩu '${normalizedCode}' đã tồn tại trong hệ thống.`
      );
    }

    const { sourceHousehold, newHousehold } =
      await this.householdRepository.splitHouseholdTransaction({
        sourceHouseholdId,
        sourceHouseholdCode: source.householdCode,
        householdCode: normalizedCode,
        apartmentId: payload.apartmentId,
        residentIds: payload.residentIds,
        newHeadResidentId: payload.newHeadResidentId,
        splitDate: payload.splitDate,
        relationships: payload.relationships || [],
        recordedById: actorUserId,
      });

    await this.eventBus.publish(
      DOMAIN_EVENTS.HOUSEHOLD_SPLIT,
      'Household',
      {
        newHouseholdId: newHousehold.id,
        newHouseholdCode: newHousehold.householdCode,
        residentCount: payload.residentIds.length,
      },
      { entityId: source.id, actorUserId }
    );

    return { sourceHousehold, newHousehold };
  }

  async changeHouseholdHead(householdId, payload, actorUserId = null) {
    const household = await this.householdRepository.findById(householdId, {
      includeDetails: true,
    });
    if (!household) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy hộ khẩu yêu cầu.');
    }

    if (household.status !== 'ACTIVE') {
      throw new AppError(409, 'CONFLICT', 'Hộ đã chuyển đi, không thể đổi chủ hộ.');
    }

    const activeMemberIds = (household.residents || [])
      .filter((resident) => resident.isActive)
      .map((resident) => resident.id);

    if (
      payload.relationships &&
      !payload.relationships.every((item) => activeMemberIds.includes(item.residentId))
    ) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Danh sách quan hệ với chủ hộ không hợp lệ.');
    }

    if (!activeMemberIds.includes(payload.newHeadResidentId)) {
      throw new AppError(
        400,
        'INVALID_REFERENCE',
        'Chủ hộ mới không thuộc hộ này hoặc đã chuyển đi.'
      );
    }

    if (household.headResidentId === payload.newHeadResidentId) {
      throw new AppError(409, 'CONFLICT', 'Người này đang là chủ hộ.');
    }

    const updatedHousehold = await this.householdRepository.changeHeadTransaction({
      householdId,
      newHeadResidentId: payload.newHeadResidentId,
      activeMemberIds,
      relationships: payload.relationships || [],
      changeDate: new Date(),
      recordedById: actorUserId,
    });

    await this.eventBus.publish(
      DOMAIN_EVENTS.RESIDENCY_CHANGED,
      'Household',
      {
        changeType: 'CHANGE_HEAD',
        previousHeadResidentId: household.headResidentId,
        newHeadResidentId: payload.newHeadResidentId,
      },
      { entityId: household.id, actorUserId }
    );

    return { household: updatedHousehold };
  }
}

module.exports = { HouseholdService };
