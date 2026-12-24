const { PrismaService } = require('../../lib/prisma');
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require('../../lib/pagination');
const { IHouseholdRepository } = require('../interfaces/IHouseholdRepository');

const HOUSEHOLD_SUMMARY_INCLUDE = Object.freeze({
  apartment: {
    select: {
      id: true,
      code: true,
      floor: true,
      areaSqm: true,
      type: true,
      status: true,
    },
  },
  headResident: {
    select: {
      id: true,
      fullName: true,
      cccd: true,
      phone: true,
    },
  },
  _count: {
    select: {
      residents: {
        where: { isActive: true },
      },
    },
  },
});

const HOUSEHOLD_DETAIL_INCLUDE = Object.freeze({
  apartment: {
    select: {
      id: true,
      code: true,
      floor: true,
      areaSqm: true,
      type: true,
      status: true,
    },
  },
  headResident: {
    select: {
      id: true,
      fullName: true,
      cccd: true,
      phone: true,
      gender: true,
      dateOfBirth: true,
      residencyStatus: true,
    },
  },
  residents: {
    where: { isActive: true },
    orderBy: [{ createdAt: 'asc' }],
  },
  vehicles: {
    orderBy: [{ isActive: 'desc' }, { registeredAt: 'desc' }],
  },
});

/**
 * Prisma implementation cho IHouseholdRepository (bọc transaction đồng bộ trạng thái căn hộ).
 */
class PrismaHouseholdRepository extends IHouseholdRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async findMany({
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
    search,
    status,
    floor,
    apartmentId,
  } = {}) {
    const where = {};

    if (status) {
      where.status = status;
    }
    if (apartmentId) {
      where.apartmentId = apartmentId;
    }
    if (floor !== undefined) {
      where.apartment = { floor };
    }
    if (search && String(search).trim()) {
      const keyword = String(search).trim();
      where.OR = [
        { householdCode: { contains: keyword, mode: 'insensitive' } },
        { apartment: { code: { contains: keyword, mode: 'insensitive' } } },
        { headResident: { fullName: { contains: keyword, mode: 'insensitive' } } },
      ];
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.household.findMany({
        where,
        include: HOUSEHOLD_SUMMARY_INCLUDE,
        orderBy: [{ createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.household.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id, { includeDetails = false } = {}) {
    return this.prisma.household.findUnique({
      where: { id },
      include: includeDetails ? HOUSEHOLD_DETAIL_INCLUDE : HOUSEHOLD_SUMMARY_INCLUDE,
    });
  }

  async findByCode(householdCode) {
    return this.prisma.household.findUnique({
      where: { householdCode },
      include: HOUSEHOLD_SUMMARY_INCLUDE,
    });
  }

  async createWithApartmentSync({
    householdCode,
    apartmentId,
    status = 'ACTIVE',
    moveInDate,
    moveOutDate = null,
    headResident = null,
    recordedById = null,
  }) {
    return this.prisma.$transaction(async (tx) => {
      let household = await tx.household.create({
        data: {
          householdCode,
          apartmentId,
          status,
          moveInDate,
          moveOutDate,
        },
        include: HOUSEHOLD_SUMMARY_INCLUDE,
      });

      if (headResident) {
        const createdHead = await tx.resident.create({
          data: {
            householdId: household.id,
            fullName: headResident.fullName,
            cccd: headResident.cccd ?? null,
            dateOfBirth: headResident.dateOfBirth,
            gender: headResident.gender,
            phone: headResident.phone ?? null,
            relationshipToHead: headResident.relationshipToHead || 'Chủ hộ',
            residencyStatus: headResident.residencyStatus || 'PERMANENT',
          },
        });

        await tx.residentHistory.create({
          data: {
            residentId: createdHead.id,
            householdId: household.id,
            changeType: 'MOVE_IN',
            changeDate: moveInDate,
            note: 'Đăng ký chủ hộ khi lập hộ khẩu mới',
            recordedById,
          },
        });

        household = await tx.household.update({
          where: { id: household.id },
          data: { headResidentId: createdHead.id },
          include: HOUSEHOLD_SUMMARY_INCLUDE,
        });
      }

      if (status === 'ACTIVE') {
        await tx.apartment.update({
          where: { id: apartmentId },
          data: { status: 'OCCUPIED' },
        });
      }

      return tx.household.findUnique({
        where: { id: household.id },
        include: HOUSEHOLD_SUMMARY_INCLUDE,
      });
    });
  }

  async updateWithApartmentSync(id, data, previousHousehold, { recordedById = null } = {}) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.household.update({
        where: { id },
        data,
        include: HOUSEHOLD_SUMMARY_INCLUDE,
      });

      if (previousHousehold.status !== 'MOVED_OUT' && updated.status === 'MOVED_OUT') {
        const activeResidents = await tx.resident.findMany({
          where: { householdId: id, isActive: true },
          select: { id: true },
        });

        if (activeResidents.length > 0) {
          await tx.resident.updateMany({
            where: { householdId: id, isActive: true },
            data: {
              residencyStatus: 'MOVED_OUT',
              isActive: false,
            },
          });

          const changeDate = updated.moveOutDate || new Date();
          await tx.residentHistory.createMany({
            data: activeResidents.map((resident) => ({
              residentId: resident.id,
              householdId: id,
              changeType: 'MOVE_OUT',
              changeDate,
              note: 'Cả hộ chuyển đi',
              recordedById,
            })),
          });
        }
      }

      const affectedApartmentIds = new Set([previousHousehold.apartmentId, updated.apartmentId]);

      for (const aptId of affectedApartmentIds) {
        const activeCount = await tx.household.count({
          where: {
            apartmentId: aptId,
            status: 'ACTIVE',
          },
        });

        await tx.apartment.update({
          where: { id: aptId },
          data: { status: activeCount > 0 ? 'OCCUPIED' : 'VACANT' },
        });
      }

      return tx.household.findUnique({
        where: { id: updated.id },
        include: HOUSEHOLD_SUMMARY_INCLUDE,
      });
    });
  }

  async splitHouseholdTransaction({
    sourceHouseholdId,
    sourceHouseholdCode,
    householdCode,
    apartmentId,
    residentIds,
    newHeadResidentId,
    splitDate,
    relationships = [],
    recordedById = null,
  }) {
    return this.prisma.$transaction(async (tx) => {
      const createdHousehold = await tx.household.create({
        data: {
          householdCode,
          apartmentId,
          status: 'ACTIVE',
          moveInDate: splitDate,
        },
      });

      await tx.apartment.update({
        where: { id: apartmentId },
        data: { status: 'OCCUPIED' },
      });

      const relMap = new Map(
        relationships.map((item) => [item.residentId, item.relationshipToHead])
      );

      for (const residentId of residentIds) {
        const relationshipToHead =
          residentId === newHeadResidentId ? 'Chủ hộ' : (relMap.get(residentId) ?? 'Thành viên');

        await tx.resident.update({
          where: { id: residentId },
          data: {
            householdId: createdHousehold.id,
            relationshipToHead,
          },
        });

        await tx.residentHistory.create({
          data: {
            residentId,
            householdId: createdHousehold.id,
            changeType: 'SPLIT',
            changeDate: splitDate,
            note: `Tách từ hộ ${sourceHouseholdCode}`,
            recordedById,
          },
        });
      }

      await tx.household.update({
        where: { id: createdHousehold.id },
        data: { headResidentId: newHeadResidentId },
      });

      const [sourceHousehold, newHousehold] = await Promise.all([
        tx.household.findUnique({
          where: { id: sourceHouseholdId },
          include: HOUSEHOLD_DETAIL_INCLUDE,
        }),
        tx.household.findUnique({
          where: { id: createdHousehold.id },
          include: HOUSEHOLD_DETAIL_INCLUDE,
        }),
      ]);

      return { sourceHousehold, newHousehold };
    });
  }

  async changeHeadTransaction({
    householdId,
    newHeadResidentId,
    activeMemberIds,
    relationships = [],
    changeDate = new Date(),
    recordedById = null,
  }) {
    return this.prisma.$transaction(async (tx) => {
      const relMap = new Map(
        relationships.map((item) => [item.residentId, item.relationshipToHead])
      );

      await tx.household.update({
        where: { id: householdId },
        data: { headResidentId: newHeadResidentId },
      });

      for (const memberId of activeMemberIds) {
        const relationshipToHead =
          memberId === newHeadResidentId ? 'Chủ hộ' : (relMap.get(memberId) ?? 'Thành viên');

        await tx.resident.update({
          where: { id: memberId },
          data: { relationshipToHead },
        });
      }

      await tx.residentHistory.create({
        data: {
          residentId: newHeadResidentId,
          householdId,
          changeType: 'CHANGE_HEAD',
          changeDate,
          note: 'Thay đổi chủ hộ',
          recordedById,
        },
      });

      return tx.household.findUnique({
        where: { id: householdId },
        include: HOUSEHOLD_DETAIL_INCLUDE,
      });
    });
  }
}

module.exports = {
  PrismaHouseholdRepository,
  HOUSEHOLD_SUMMARY_INCLUDE,
  HOUSEHOLD_DETAIL_INCLUDE,
};
