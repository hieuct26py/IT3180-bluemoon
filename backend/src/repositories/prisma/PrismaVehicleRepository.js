const { PrismaService } = require('../../lib/prisma');
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require('../../lib/pagination');
const { IVehicleRepository } = require('../interfaces/IVehicleRepository');

const VEHICLE_INCLUDE = Object.freeze({
  household: {
    select: {
      id: true,
      householdCode: true,
      status: true,
      apartment: {
        select: {
          id: true,
          code: true,
          floor: true,
        },
      },
      headResident: {
        select: {
          id: true,
          fullName: true,
        },
      },
    },
  },
});

/**
 * Chuẩn hóa bản ghi phương tiện gửi xe tương thích hợp đồng Frontend & OpenAPI.
 */
function formatVehicle(record) {
  if (!record) {
    return null;
  }

  const { household, ...rest } = record;
  return {
    ...rest,
    household: household
      ? {
          id: household.id,
          householdCode: household.householdCode,
          status: household.status,
          apartmentCode: household.apartment?.code ?? null,
          apartment: household.apartment
            ? {
                id: household.apartment.id,
                code: household.apartment.code,
                floor: household.apartment.floor,
              }
            : null,
          headResident: household.headResident
            ? {
                id: household.headResident.id,
                fullName: household.headResident.fullName,
              }
            : null,
        }
      : null,
  };
}

/**
 * Prisma implementation cho IVehicleRepository (quản lý đăng ký & ngừng gửi xe mềm).
 */
class PrismaVehicleRepository extends IVehicleRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async findMany({
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
    householdId,
    vehicleType,
    isActive,
    licensePlate,
    search,
  } = {}) {
    const where = {};

    if (typeof isActive === 'boolean') {
      where.isActive = isActive;
    }
    if (householdId) {
      where.householdId = householdId;
    }
    if (vehicleType) {
      where.vehicleType = vehicleType;
    }
    if (licensePlate && String(licensePlate).trim()) {
      where.licensePlate = {
        contains: String(licensePlate).trim(),
        mode: 'insensitive',
      };
    }
    if (search && String(search).trim()) {
      const keyword = String(search).trim();
      where.OR = [
        { licensePlate: { contains: keyword, mode: 'insensitive' } },
        { household: { householdCode: { contains: keyword, mode: 'insensitive' } } },
        { household: { apartment: { code: { contains: keyword, mode: 'insensitive' } } } },
      ];
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.vehicle.findMany({
        where,
        include: VEHICLE_INCLUDE,
        orderBy: [{ isActive: 'desc' }, { registeredAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.vehicle.count({ where }),
    ]);

    return {
      items: items.map(formatVehicle),
      total,
    };
  }

  async findById(id) {
    const record = await this.prisma.vehicle.findUnique({
      where: { id },
      include: VEHICLE_INCLUDE,
    });
    return formatVehicle(record);
  }

  async findActiveByLicensePlate(licensePlate, excludeId) {
    const where = {
      licensePlate: {
        equals: licensePlate,
        mode: 'insensitive',
      },
      isActive: true,
    };

    if (excludeId) {
      where.id = { not: excludeId };
    }

    const record = await this.prisma.vehicle.findFirst({
      where,
      include: VEHICLE_INCLUDE,
    });
    return formatVehicle(record);
  }

  async create(data) {
    const record = await this.prisma.vehicle.create({
      data,
      include: VEHICLE_INCLUDE,
    });
    return formatVehicle(record);
  }

  async update(id, data) {
    const record = await this.prisma.vehicle.update({
      where: { id },
      data,
      include: VEHICLE_INCLUDE,
    });
    return formatVehicle(record);
  }

  async softUnregister(id, unregisteredAt) {
    const record = await this.prisma.vehicle.update({
      where: { id },
      data: {
        isActive: false,
        unregisteredAt,
      },
      include: VEHICLE_INCLUDE,
    });
    return formatVehicle(record);
  }
}

module.exports = { PrismaVehicleRepository, formatVehicle, VEHICLE_INCLUDE };
