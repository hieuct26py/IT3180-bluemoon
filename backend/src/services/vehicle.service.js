const { AppError } = require('../middlewares/errorHandler');
const { DomainEventBus } = require('../events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../events/eventTypes');
const { buildPaginationMeta } = require('../lib/pagination');
const { PrismaVehicleRepository } = require('../repositories/prisma/PrismaVehicleRepository');
const { PrismaHouseholdRepository } = require('../repositories/prisma/PrismaHouseholdRepository');
const { normalizeLicensePlate } = require('../validators/vehicle.validator');

/**
 * Chuẩn hóa ngày về 00:00:00 UTC để so sánh date-only chính xác không lệch múi giờ.
 */
function toUtcDateOnly(value) {
  if (!value) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Lấy ngày hiện tại theo múi giờ Việt Nam (Asia/Ho_Chi_Minh) rồi neo về 00:00:00 UTC để lưu cột DATE.
 */
function getVietnamTodayUtcDate(now = new Date()) {
  const vnDateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return new Date(`${vnDateStr}T00:00:00.000Z`);
}

function throwDuplicateLicensePlate(licensePlate) {
  throw new AppError(
    409,
    'DUPLICATE_LICENSE_PLATE',
    `Biển số xe '${licensePlate}' đang được đăng ký hoạt động trong hệ thống`
  );
}

/**
 * Service quản lý nghiệp vụ phương tiện gửi xe theo hộ khẩu (v2.0 - FR-21).
 */
class VehicleService {
  constructor({
    vehicleRepository = new PrismaVehicleRepository(),
    householdRepository = new PrismaHouseholdRepository(),
    eventBus = DomainEventBus.getInstance(),
  } = {}) {
    this.vehicleRepository = vehicleRepository;
    this.householdRepository = householdRepository;
    this.eventBus = eventBus;
  }

  async listVehicles(query = {}) {
    const { items, total } = await this.vehicleRepository.findMany(query);
    return {
      items,
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async createVehicle(payload, actorUserId = null) {
    const household = await this.householdRepository.findById(payload.householdId);
    if (!household) {
      throw new AppError(404, 'HOUSEHOLD_NOT_FOUND', 'Không tìm thấy hộ khẩu yêu cầu');
    }
    if (household.status !== 'ACTIVE') {
      throw new AppError(
        409,
        'HOUSEHOLD_INACTIVE',
        'Chỉ được đăng ký phương tiện cho hộ khẩu đang cư trú (ACTIVE)'
      );
    }

    const licensePlate = normalizeLicensePlate(payload.licensePlate);
    const existing = await this.vehicleRepository.findActiveByLicensePlate(licensePlate);
    if (existing) {
      throwDuplicateLicensePlate(licensePlate);
    }

    const registeredAt = payload.registeredAt
      ? toUtcDateOnly(payload.registeredAt)
      : getVietnamTodayUtcDate();

    let vehicle;
    try {
      vehicle = await this.vehicleRepository.create({
        householdId: payload.householdId,
        licensePlate,
        vehicleType: payload.vehicleType,
        isActive: true,
        registeredAt,
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        throwDuplicateLicensePlate(licensePlate);
      }
      throw error;
    }

    await this.eventBus.publish(
      DOMAIN_EVENTS.RESIDENCY_CHANGED,
      'Vehicle',
      {
        action: 'VEHICLE_REGISTERED',
        householdId: vehicle.householdId,
        licensePlate: vehicle.licensePlate,
        vehicleType: vehicle.vehicleType,
      },
      { entityId: vehicle.id, actorUserId }
    );

    return { vehicle };
  }

  async updateVehicle(id, payload, actorUserId = null) {
    const existing = await this.vehicleRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phương tiện yêu cầu');
    }
    if (!existing.isActive) {
      throw new AppError(
        409,
        'VEHICLE_ALREADY_UNREGISTERED',
        'Không thể cập nhật phương tiện đã ngừng gửi xe'
      );
    }

    const updateData = {};
    let candidatePlate = existing.licensePlate;

    if (payload.licensePlate !== undefined) {
      const normalizedPlate = normalizeLicensePlate(payload.licensePlate);
      candidatePlate = normalizedPlate;
      if (normalizedPlate.toUpperCase() !== String(existing.licensePlate || '').toUpperCase()) {
        const duplicate = await this.vehicleRepository.findActiveByLicensePlate(
          normalizedPlate,
          id
        );
        if (duplicate) {
          throwDuplicateLicensePlate(normalizedPlate);
        }
      }
      updateData.licensePlate = normalizedPlate;
    }

    if (payload.vehicleType !== undefined) {
      updateData.vehicleType = payload.vehicleType;
    }

    if (payload.registeredAt !== undefined) {
      updateData.registeredAt = toUtcDateOnly(payload.registeredAt);
    }

    let vehicle;
    try {
      vehicle = await this.vehicleRepository.update(id, updateData);
    } catch (error) {
      if (error?.code === 'P2002') {
        throwDuplicateLicensePlate(candidatePlate);
      }
      throw error;
    }

    await this.eventBus.publish(
      DOMAIN_EVENTS.RESIDENCY_CHANGED,
      'Vehicle',
      {
        action: 'VEHICLE_UPDATED',
        householdId: vehicle.householdId,
        licensePlate: vehicle.licensePlate,
        vehicleType: vehicle.vehicleType,
        updatedFields: Object.keys(updateData),
      },
      { entityId: vehicle.id, actorUserId }
    );

    return { vehicle };
  }

  async unregisterVehicle(id, options = {}, actorUserId = null) {
    const existing = await this.vehicleRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phương tiện yêu cầu');
    }
    if (!existing.isActive) {
      throw new AppError(
        409,
        'VEHICLE_ALREADY_UNREGISTERED',
        'Phương tiện này đã ngừng gửi xe trước đó'
      );
    }

    const unregisteredAt = options.unregisteredAt
      ? toUtcDateOnly(options.unregisteredAt)
      : getVietnamTodayUtcDate();
    const registeredAt = toUtcDateOnly(existing.registeredAt);
    if (registeredAt && unregisteredAt < registeredAt) {
      throw new AppError(
        400,
        'INVALID_UNREGISTER_DATE',
        'Ngày ngừng gửi xe không được trước ngày đăng ký'
      );
    }

    const vehicle = await this.vehicleRepository.softUnregister(id, unregisteredAt);

    await this.eventBus.publish(
      DOMAIN_EVENTS.RESIDENCY_CHANGED,
      'Vehicle',
      {
        action: 'VEHICLE_UNREGISTERED',
        householdId: vehicle.householdId,
        licensePlate: vehicle.licensePlate,
        vehicleType: vehicle.vehicleType,
        unregisteredAt: unregisteredAt.toISOString().slice(0, 10),
      },
      { entityId: vehicle.id, actorUserId }
    );

    return { vehicle };
  }
}

module.exports = { VehicleService, toUtcDateOnly, getVietnamTodayUtcDate };
