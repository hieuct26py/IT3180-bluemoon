const { PrismaService } = require('../../lib/prisma');
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require('../../lib/pagination');
const { IResidentRepository } = require('../interfaces/IResidentRepository');

const RESIDENT_INCLUDE = Object.freeze({
  household: {
    select: {
      id: true,
      householdCode: true,
      headResidentId: true,
      status: true,
      apartment: {
        select: {
          code: true,
        },
      },
    },
  },
});

const RESIDENT_HISTORY_SELECT = Object.freeze({
  id: true,
  changeType: true,
  changeDate: true,
  note: true,
  createdAt: true,
  resident: {
    select: {
      id: true,
      fullName: true,
    },
  },
  household: {
    select: {
      id: true,
      householdCode: true,
    },
  },
  recordedBy: {
    select: {
      id: true,
      fullName: true,
    },
  },
});

/**
 * Chuẩn hóa bản ghi nhân khẩu khớp hợp đồng OpenAPI (`isHead` + `household.{id,householdCode,apartmentCode}`).
 */
function formatResident(record) {
  if (!record) {
    return null;
  }

  const { household, ...rest } = record;
  return {
    ...rest,
    isHead: household ? household.headResidentId === record.id : false,
    household: household
      ? {
          id: household.id,
          householdCode: household.householdCode,
          apartmentCode: household.apartment?.code ?? null,
        }
      : null,
  };
}

/**
 * Prisma implementation cho IResidentRepository (bọc transaction ghi lịch sử biến động).
 */
class PrismaResidentRepository extends IResidentRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async findMany({
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
    search,
    householdId,
    residencyStatus,
    isActive = true,
  } = {}) {
    const where = { isActive };

    if (householdId) {
      where.householdId = householdId;
    }
    if (residencyStatus) {
      where.residencyStatus = residencyStatus;
    }
    if (search && String(search).trim()) {
      const keyword = String(search).trim();
      where.OR = [
        { fullName: { contains: keyword, mode: 'insensitive' } },
        { cccd: { contains: keyword, mode: 'insensitive' } },
        { phone: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;
    const [rows, total] = await Promise.all([
      this.prisma.resident.findMany({
        where,
        include: RESIDENT_INCLUDE,
        orderBy: [{ fullName: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.resident.count({ where }),
    ]);

    return { items: rows.map(formatResident), total };
  }

  async findById(id) {
    const row = await this.prisma.resident.findUnique({
      where: { id },
      include: RESIDENT_INCLUDE,
    });
    return formatResident(row);
  }

  async findByCccd(cccd) {
    return this.prisma.resident.findUnique({
      where: { cccd },
    });
  }

  async createWithHistory({ residentData, historyData }) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.resident.create({
        data: {
          ...residentData,
          residencyStatus: 'PERMANENT',
          isActive: true,
        },
        include: RESIDENT_INCLUDE,
      });

      await tx.residentHistory.create({
        data: {
          residentId: created.id,
          householdId: created.householdId,
          changeType: historyData.changeType,
          changeDate: historyData.changeDate,
          note: historyData.note ?? null,
          recordedById: historyData.recordedById ?? null,
        },
      });

      return formatResident(created);
    });
  }

  async updateWithHistory(id, updateData, historyData = null) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.resident.update({
        where: { id },
        data: updateData,
        include: RESIDENT_INCLUDE,
      });

      if (historyData) {
        await tx.residentHistory.create({
          data: {
            residentId: updated.id,
            householdId: updated.householdId,
            changeType: historyData.changeType,
            changeDate: historyData.changeDate,
            note: historyData.note ?? null,
            recordedById: historyData.recordedById ?? null,
          },
        });
      }

      return formatResident(updated);
    });
  }

  async softDeleteWithHistory(id, { changeType, changeDate, note = null, recordedById = null }) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.resident.update({
        where: { id },
        data: {
          isActive: false,
          residencyStatus: 'MOVED_OUT',
        },
        include: RESIDENT_INCLUDE,
      });

      await tx.temporaryResidence.updateMany({
        where: {
          residentId: id,
          status: 'ACTIVE',
        },
        data: {
          status: 'EXPIRED',
        },
      });

      await tx.residentHistory.create({
        data: {
          residentId: id,
          householdId: updated.householdId,
          changeType,
          changeDate,
          note,
          recordedById,
        },
      });

      return formatResident(updated);
    });
  }

  async findHistories({
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
    residentId,
    householdId,
    changeType,
    from,
    to,
  } = {}) {
    const where = {};

    if (residentId) {
      where.residentId = residentId;
    }
    if (householdId) {
      where.householdId = householdId;
    }
    if (changeType) {
      where.changeType = changeType;
    }
    if (from || to) {
      where.changeDate = {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      };
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.residentHistory.findMany({
        where,
        select: RESIDENT_HISTORY_SELECT,
        orderBy: [{ changeDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.residentHistory.count({ where }),
    ]);

    return { items, total };
  }
}

module.exports = {
  PrismaResidentRepository,
  RESIDENT_INCLUDE,
  RESIDENT_HISTORY_SELECT,
  formatResident,
};
