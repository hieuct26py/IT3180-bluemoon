const { AppError } = require('../middlewares/errorHandler');
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  buildPaginationMeta,
} = require('../lib/pagination');
const { DomainEventBus } = require('../events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../events/eventTypes');
const { PrismaFeeRepository } = require('../repositories/prisma/PrismaFeeRepository');
const { AreaBasedFeeStrategy } = require('../patterns/strategies/fee/AreaBasedFeeStrategy');

/**
 * Nghiệp vụ quản lý Danh mục Khoản thu & Định mức đơn giá (FR-12).
 * Mọi thay đổi đơn giá tự động phát sự kiện FEE_PRICE_UPDATED để AuditLogObserver lưu vết.
 */
class FeeTypeService {
  constructor({
    feeRepository = new PrismaFeeRepository(),
    areaBasedFeeStrategy = new AreaBasedFeeStrategy(),
    eventBus = DomainEventBus.getInstance(),
  } = {}) {
    this.feeRepository = feeRepository;
    this.areaBasedFeeStrategy = areaBasedFeeStrategy;
    this.eventBus = eventBus;
  }

  async listFeeTypes(filters = {}) {
    const safePage = Math.max(1, Number(filters.page) || DEFAULT_PAGE);
    const safeLimit = Math.min(Math.max(1, Number(filters.limit) || DEFAULT_LIMIT), MAX_LIMIT);
    const normalizedSearch =
      filters.search && String(filters.search).trim() ? String(filters.search).trim() : undefined;

    const { items, total } = await this.feeRepository.findMany({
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

  async createFeeType(payload, actorUserId = null) {
    const normalizedCode = String(payload.code).trim().toUpperCase();
    const existing = await this.feeRepository.findByCode(normalizedCode);

    if (existing) {
      throw new AppError(
        409,
        'DUPLICATE_ENTRY',
        `Mã khoản thu '${normalizedCode}' đã tồn tại trong hệ thống.`
      );
    }

    if (payload.calculationMethod === 'BY_AREA') {
      this.areaBasedFeeStrategy.validateUnitPrice(normalizedCode, payload.unitPrice);
    }

    const feeType = await this.feeRepository.create({
      code: normalizedCode,
      name: String(payload.name).trim(),
      category: payload.category,
      calculationMethod: payload.calculationMethod,
      unitPrice: payload.unitPrice,
      unit: payload.unit ?? null,
      isActive: payload.isActive ?? true,
      description: payload.description ?? null,
    });

    await this.eventBus.publish(
      DOMAIN_EVENTS.FEE_PRICE_UPDATED,
      'FeeType',
      {
        action: 'FEE_TYPE_CREATED',
        code: feeType.code,
        name: feeType.name,
        category: feeType.category,
        calculationMethod: feeType.calculationMethod,
        previousUnitPrice: null,
        newUnitPrice: feeType.unitPrice,
      },
      { entityId: feeType.id, actorUserId }
    );

    return { feeType };
  }

  async updateFeeType(id, payload, actorUserId = null) {
    const existing = await this.feeRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy khoản thu yêu cầu.');
    }

    const updateData = {};

    if (payload.name !== undefined) {
      updateData.name = String(payload.name).trim();
    }
    if (payload.category !== undefined) {
      updateData.category = payload.category;
    }
    if (payload.calculationMethod !== undefined) {
      updateData.calculationMethod = payload.calculationMethod;
    }
    if (payload.unitPrice !== undefined) {
      updateData.unitPrice = payload.unitPrice;
    }
    if (payload.unit !== undefined) {
      updateData.unit = payload.unit;
    }
    if (payload.isActive !== undefined) {
      updateData.isActive = payload.isActive;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description;
    }

    const effectiveMethod = updateData.calculationMethod ?? existing.calculationMethod;
    const effectiveUnitPrice = updateData.unitPrice ?? existing.unitPrice;

    if (effectiveMethod === 'BY_AREA') {
      this.areaBasedFeeStrategy.validateUnitPrice(existing.code, effectiveUnitPrice);
    }

    const feeType = await this.feeRepository.update(id, updateData);

    const priceChanged = existing.unitPrice !== feeType.unitPrice;
    if (priceChanged || existing.isActive !== feeType.isActive) {
      await this.eventBus.publish(
        DOMAIN_EVENTS.FEE_PRICE_UPDATED,
        'FeeType',
        {
          action: priceChanged ? 'FEE_PRICE_UPDATED' : 'FEE_TYPE_STATUS_UPDATED',
          code: feeType.code,
          name: feeType.name,
          previousUnitPrice: existing.unitPrice,
          newUnitPrice: feeType.unitPrice,
          previousIsActive: existing.isActive,
          newIsActive: feeType.isActive,
        },
        { entityId: feeType.id, actorUserId }
      );
    }

    return { feeType };
  }

  async deleteFeeType(id, actorUserId = null) {
    const existing = await this.feeRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy khoản thu yêu cầu.');
    }

    const feeType = existing.isActive ? await this.feeRepository.softDelete(id) : existing;

    if (existing.isActive) {
      await this.eventBus.publish(
        DOMAIN_EVENTS.FEE_PRICE_UPDATED,
        'FeeType',
        {
          action: 'FEE_TYPE_DEACTIVATED',
          code: feeType.code,
          name: feeType.name,
          previousIsActive: true,
          newIsActive: false,
        },
        { entityId: feeType.id, actorUserId }
      );
    }

    return { feeType };
  }

  async listVoluntaryCampaigns(filters = {}) {
    return this.listFeeTypes({
      ...filters,
      category: 'VOLUNTARY',
      calculationMethod: 'VOLUNTARY',
    });
  }

  async createVoluntaryCampaign(payload, actorUserId = null) {
    const normalizedCode = String(payload.code).trim().toUpperCase();
    const existing = await this.feeRepository.findByCode(normalizedCode);

    if (existing) {
      throw new AppError(
        409,
        'DUPLICATE_ENTRY',
        `Mã đợt đóng góp '${normalizedCode}' đã tồn tại trong hệ thống.`
      );
    }

    const campaign = await this.feeRepository.create({
      code: normalizedCode,
      name: String(payload.name).trim(),
      category: 'VOLUNTARY',
      calculationMethod: 'VOLUNTARY',
      unitPrice: payload.unitPrice ?? 0,
      unit: payload.unit ?? 'VND',
      isActive: payload.isActive ?? true,
      description: payload.description ?? null,
    });

    await this.eventBus.publish(
      DOMAIN_EVENTS.FEE_PRICE_UPDATED,
      'FeeType',
      {
        action: 'VOLUNTARY_CAMPAIGN_CREATED',
        code: campaign.code,
        name: campaign.name,
        category: campaign.category,
        suggestedUnitPrice: campaign.unitPrice,
      },
      { entityId: campaign.id, actorUserId }
    );

    return { campaign };
  }
}

module.exports = { FeeTypeService };
