const { AppError } = require('../middlewares/errorHandler');
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  buildPaginationMeta,
} = require('../lib/pagination');
const { DomainEventBus } = require('../events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../events/eventTypes');
const {
  PrismaBillingPeriodRepository,
} = require('../repositories/prisma/PrismaBillingPeriodRepository');
const { PrismaFeeRepository } = require('../repositories/prisma/PrismaFeeRepository');
const { PrismaInvoiceRepository } = require('../repositories/prisma/PrismaInvoiceRepository');
const {
  createDefaultFeeCalculator,
  ParkingFeeStrategy,
  DEFAULT_MOTORBIKE_PRICE,
  DEFAULT_CAR_PRICE,
} = require('../patterns/strategies/fee');

/**
 * Nghiệp vụ quản lý Kỳ thu phí hàng tháng (FR-14): tạo kỳ thu, phát hành hóa đơn (snapshot) & chốt sổ.
 */
class BillingPeriodService {
  constructor({
    billingPeriodRepository = new PrismaBillingPeriodRepository(),
    feeRepository = new PrismaFeeRepository(),
    invoiceRepository = new PrismaInvoiceRepository(),
    feeCalculator = createDefaultFeeCalculator(),
    parkingFeeStrategy = new ParkingFeeStrategy(),
    eventBus = DomainEventBus.getInstance(),
  } = {}) {
    this.billingPeriodRepository = billingPeriodRepository;
    this.feeRepository = feeRepository;
    this.invoiceRepository = invoiceRepository;
    this.feeCalculator = feeCalculator;
    this.parkingFeeStrategy = parkingFeeStrategy;
    this.eventBus = eventBus;
  }

  async listBillingPeriods(filters = {}) {
    const safePage = Math.max(1, Number(filters.page) || DEFAULT_PAGE);
    const safeLimit = Math.min(Math.max(1, Number(filters.limit) || DEFAULT_LIMIT), MAX_LIMIT);
    const normalizedSearch =
      filters.search && String(filters.search).trim() ? String(filters.search).trim() : undefined;

    const { items, total } = await this.billingPeriodRepository.findMany({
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

  async createBillingPeriod(payload, actorUserId = null) {
    const paddedMonth = String(payload.month).padStart(2, '0');
    const code = payload.code
      ? String(payload.code).trim().toUpperCase()
      : `${payload.year}-${paddedMonth}`;
    const name = payload.name
      ? String(payload.name).trim()
      : `Kỳ thu tháng ${paddedMonth}/${payload.year}`;

    const existingByYearMonth = await this.billingPeriodRepository.findByYearMonth(
      payload.year,
      payload.month
    );
    if (existingByYearMonth) {
      throw new AppError(
        409,
        'DUPLICATE_ENTRY',
        `Kỳ thu tháng ${paddedMonth}/${payload.year} đã tồn tại trong hệ thống.`
      );
    }

    const existingByCode = await this.billingPeriodRepository.findByCode(code);
    if (existingByCode) {
      throw new AppError(409, 'DUPLICATE_ENTRY', `Mã kỳ thu '${code}' đã tồn tại trong hệ thống.`);
    }

    const billingPeriod = await this.billingPeriodRepository.create({
      code,
      name,
      year: payload.year,
      month: payload.month,
      dueDate: payload.dueDate,
      status: 'OPEN',
    });

    await this.eventBus.publish(
      DOMAIN_EVENTS.BILLING_PERIOD_PUBLISHED,
      'BillingPeriod',
      {
        action: 'BILLING_PERIOD_CREATED',
        code: billingPeriod.code,
        name: billingPeriod.name,
        year: billingPeriod.year,
        month: billingPeriod.month,
        dueDate: billingPeriod.dueDate,
      },
      { entityId: billingPeriod.id, actorUserId }
    );

    return { billingPeriod };
  }

  _calculateFeeLineItem(feeType, household) {
    const areaSqm = Number(household.apartment?.areaSqm ?? 0);

    if (feeType.calculationMethod === 'BY_AREA') {
      const amount = this.feeCalculator.calculateByMethod('BY_AREA', {
        areaSqm,
        unitPrice: feeType.unitPrice,
      });

      return {
        feeTypeId: feeType.id,
        feeName: feeType.name,
        quantity: areaSqm,
        unitPrice: feeType.unitPrice,
        amount,
        note: feeType.unit ? `${areaSqm} ${feeType.unit}` : null,
      };
    }

    if (feeType.calculationMethod === 'FIXED') {
      const amount = Math.round(feeType.unitPrice);
      return {
        feeTypeId: feeType.id,
        feeName: feeType.name,
        quantity: 1,
        unitPrice: feeType.unitPrice,
        amount,
        note: feeType.unit ? `1 ${feeType.unit}` : null,
      };
    }

    throw new AppError(
      400,
      'UNSUPPORTED_FEE_METHOD',
      `Phương thức '${feeType.calculationMethod}' của khoản thu '${feeType.code}' không hỗ trợ phát hành kỳ thu tự động`
    );
  }

  async generateInvoices(billingPeriodId, payload = {}, actorUserId = null) {
    const billingPeriod = await this.billingPeriodRepository.findById(billingPeriodId);
    if (!billingPeriod) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy kỳ thu yêu cầu.');
    }

    if (billingPeriod.status === 'CLOSED') {
      throw new AppError(
        409,
        'BILLING_PERIOD_CLOSED',
        'Kỳ thu đã chốt sổ, không thể phát hành hóa đơn.'
      );
    }

    let feeTypes;
    if (Array.isArray(payload.feeTypeIds) && payload.feeTypeIds.length > 0) {
      const requested = await this.feeRepository.findByIds(payload.feeTypeIds);
      if (requested.length !== payload.feeTypeIds.length) {
        throw new AppError(400, 'INVALID_FEE_TYPES', 'Một số khoản thu được chọn không tồn tại.');
      }
      feeTypes = requested.filter((item) => item.isActive);
      if (feeTypes.length !== requested.length) {
        throw new AppError(
          400,
          'INACTIVE_FEE_TYPES',
          'Không thể phát hành hóa đơn với khoản thu đã ngừng áp dụng.'
        );
      }
    } else {
      feeTypes = await this.feeRepository.findActiveByCategory('MANDATORY');
    }

    if (!feeTypes || feeTypes.length === 0) {
      throw new AppError(
        400,
        'NO_ACTIVE_FEE_TYPES',
        'Không có khoản thu bắt buộc đang hoạt động để phát hành hóa đơn.'
      );
    }

    const activeHouseholds = await this.invoiceRepository.findActiveHouseholdsWithApartment();
    if (!activeHouseholds || activeHouseholds.length === 0) {
      throw new AppError(
        400,
        'NO_ACTIVE_HOUSEHOLDS',
        'Không có hộ khẩu đang cư trú để phát hành hóa đơn.'
      );
    }

    let invoicePayloads = [];

    if (typeof this.invoiceRepository.findInvoicesWithFeeTypeIdsByPeriod === 'function') {
      const existingInvoices =
        await this.invoiceRepository.findInvoicesWithFeeTypeIdsByPeriod(billingPeriodId);
      const existingByHousehold = new Map(existingInvoices.map((inv) => [inv.householdId, inv]));
      const requestedFeeTypeIds = new Set(feeTypes.map((ft) => ft.id));

      const alreadyGeneratedIds = existingInvoices
        .filter((inv) => (inv.items || []).some((item) => requestedFeeTypeIds.has(item.feeTypeId)))
        .map((inv) => inv.householdId);

      if (alreadyGeneratedIds.length > 0 && !payload.skipExisting) {
        throw new AppError(
          409,
          'DUPLICATE_PERIOD_GENERATION',
          'Kỳ thu này đã được phát hành hóa đơn trước đó.'
        );
      }

      for (const household of activeHouseholds) {
        const existingInv = existingByHousehold.get(household.id);
        const existingFeeIds = new Set((existingInv?.items || []).map((item) => item.feeTypeId));
        const missingFeeTypes = feeTypes.filter((ft) => !existingFeeIds.has(ft.id));

        if (missingFeeTypes.length === 0) {
          continue;
        }

        const items = missingFeeTypes.map((feeType) =>
          this._calculateFeeLineItem(feeType, household)
        );
        const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

        invoicePayloads.push({
          invoiceCode: `INV-${billingPeriod.code}-${household.householdCode}`,
          billingPeriodId: billingPeriod.id,
          householdId: household.id,
          totalAmount,
          dueDate: billingPeriod.dueDate,
          items,
        });
      }

      if (invoicePayloads.length === 0) {
        throw new AppError(
          409,
          'DUPLICATE_PERIOD_GENERATION',
          'Toàn bộ hộ khẩu đang cư trú đã có hóa đơn trong kỳ thu này.'
        );
      }
    } else {
      const existingHouseholdIds =
        await this.invoiceRepository.findExistingHouseholdIdsByPeriod(billingPeriodId);
      if (existingHouseholdIds.length > 0 && !payload.skipExisting) {
        throw new AppError(
          409,
          'DUPLICATE_PERIOD_GENERATION',
          'Kỳ thu này đã được phát hành hóa đơn trước đó.'
        );
      }

      const existingSet = new Set(existingHouseholdIds);
      const targetHouseholds = activeHouseholds.filter((hh) => !existingSet.has(hh.id));

      if (targetHouseholds.length === 0) {
        throw new AppError(
          409,
          'DUPLICATE_PERIOD_GENERATION',
          'Toàn bộ hộ khẩu đang cư trú đã có hóa đơn trong kỳ thu này.'
        );
      }

      invoicePayloads = targetHouseholds.map((household) => {
        const items = feeTypes.map((feeType) => this._calculateFeeLineItem(feeType, household));
        const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

        return {
          invoiceCode: `INV-${billingPeriod.code}-${household.householdCode}`,
          billingPeriodId: billingPeriod.id,
          householdId: household.id,
          totalAmount,
          dueDate: billingPeriod.dueDate,
          items,
        };
      });
    }

    const invoices =
      await this.invoiceRepository.createInvoicesWithItemsTransaction(invoicePayloads);
    const grandTotal = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);

    await this.eventBus.publish(
      DOMAIN_EVENTS.BILLING_PERIOD_PUBLISHED,
      'BillingPeriod',
      {
        action: 'INVOICES_GENERATED',
        code: billingPeriod.code,
        generatedCount: invoices.length,
        totalAmount: grandTotal,
        feeCodes: feeTypes.map((fee) => fee.code),
      },
      { entityId: billingPeriod.id, actorUserId }
    );

    return {
      billingPeriod,
      generatedCount: invoices.length,
      invoices,
    };
  }

  async calculateParkingFees(billingPeriodId, payload = {}, actorUserId = null) {
    const billingPeriod = await this.billingPeriodRepository.findById(billingPeriodId);
    if (!billingPeriod) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy kỳ thu yêu cầu.');
    }

    if (billingPeriod.status === 'CLOSED') {
      throw new AppError(
        409,
        'BILLING_PERIOD_CLOSED',
        'Kỳ thu đã chốt sổ, không thể tính phí gửi xe.'
      );
    }

    const parkingFeeTypes = await this.feeRepository.findActiveByCategory('PARKING');
    const motorbikeFeeType = parkingFeeTypes.find((ft) => ft.code === 'PARKING_MOTORBIKE');
    const carFeeType = parkingFeeTypes.find((ft) => ft.code === 'PARKING_CAR');

    if (!motorbikeFeeType && !carFeeType) {
      throw new AppError(
        400,
        'NO_ACTIVE_PARKING_FEE_TYPES',
        'Chưa cấu hình khoản thu phí gửi xe đang hoạt động (PARKING_MOTORBIKE / PARKING_CAR).'
      );
    }

    const motorbikePrice = motorbikeFeeType?.unitPrice ?? DEFAULT_MOTORBIKE_PRICE;
    const carPrice = carFeeType?.unitPrice ?? DEFAULT_CAR_PRICE;
    const proRata = Boolean(payload.proRata);

    const households = await this.invoiceRepository.findActiveHouseholdsWithVehicles();
    const entries = [];
    let totalMotorbikes = 0;
    let totalCars = 0;
    let totalParkingAmount = 0;

    for (const household of households) {
      const billableVehicles = (household.vehicles || []).filter((vehicle) =>
        this.parkingFeeStrategy.isVehicleBillableForPeriod(
          vehicle,
          billingPeriod.year,
          billingPeriod.month
        )
      );

      const motorbikes = billableVehicles.filter((v) => v.vehicleType === 'MOTORBIKE');
      const cars = billableVehicles.filter((v) => v.vehicleType === 'CAR');
      const items = [];

      if (motorbikes.length > 0 && motorbikeFeeType) {
        const amount = this.parkingFeeStrategy.calculate({
          vehicles: motorbikes,
          year: billingPeriod.year,
          month: billingPeriod.month,
          prices: { MOTORBIKE: motorbikePrice },
          proRata,
        });
        items.push({
          feeTypeId: motorbikeFeeType.id,
          feeName: motorbikeFeeType.name,
          quantity: motorbikes.length,
          unitPrice: motorbikePrice,
          amount,
          note: `${motorbikes.length} xe máy${proRata ? ' (pro-rata)' : ''}`,
        });
        totalMotorbikes += motorbikes.length;
        totalParkingAmount += amount;
      }

      if (cars.length > 0 && carFeeType) {
        const amount = this.parkingFeeStrategy.calculate({
          vehicles: cars,
          year: billingPeriod.year,
          month: billingPeriod.month,
          prices: { CAR: carPrice },
          proRata,
        });
        items.push({
          feeTypeId: carFeeType.id,
          feeName: carFeeType.name,
          quantity: cars.length,
          unitPrice: carPrice,
          amount,
          note: `${cars.length} ô tô${proRata ? ' (pro-rata)' : ''}`,
        });
        totalCars += cars.length;
        totalParkingAmount += amount;
      }

      entries.push({ household, items });
    }

    const updatedInvoices = await this.invoiceRepository.upsertInvoiceItemsByCategoryTransaction(
      billingPeriod,
      entries,
      'PARKING'
    );

    await this.eventBus.publish(
      DOMAIN_EVENTS.BILLING_PERIOD_PUBLISHED,
      'BillingPeriod',
      {
        action: 'PARKING_FEES_CALCULATED',
        code: billingPeriod.code,
        affectedInvoices: updatedInvoices.length,
        totalMotorbikes,
        totalCars,
        totalParkingAmount,
        proRata,
      },
      { entityId: billingPeriod.id, actorUserId }
    );

    return {
      billingPeriod,
      summary: {
        processedHouseholds: households.length,
        affectedInvoices: updatedInvoices.length,
        totalMotorbikes,
        totalCars,
        totalParkingAmount,
        proRata,
      },
      invoices: updatedInvoices,
    };
  }

  async closeBillingPeriod(id, actorUserId = null) {
    const existing = await this.billingPeriodRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy kỳ thu yêu cầu.');
    }

    if (existing.status === 'CLOSED') {
      throw new AppError(
        409,
        'BILLING_PERIOD_ALREADY_CLOSED',
        'Kỳ thu này đã được chốt sổ trước đó.'
      );
    }

    const billingPeriod = await this.billingPeriodRepository.updateStatus(id, 'CLOSED');

    await this.eventBus.publish(
      DOMAIN_EVENTS.BILLING_PERIOD_PUBLISHED,
      'BillingPeriod',
      {
        action: 'BILLING_PERIOD_CLOSED',
        code: billingPeriod.code,
        previousStatus: existing.status,
        newStatus: 'CLOSED',
      },
      { entityId: billingPeriod.id, actorUserId }
    );

    return { billingPeriod };
  }
}

module.exports = { BillingPeriodService };
