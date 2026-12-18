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
      existing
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
}

module.exports = { HouseholdService };
