const { PrismaService } = require('../../lib/prisma');
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require('../../lib/pagination');
const { ITemporaryResidenceRepository } = require('../interfaces/ITemporaryResidenceRepository');

const TEMPORARY_RESIDENCE_INCLUDE = Object.freeze({
  resident: {
    select: {
      id: true,
      fullName: true,
      cccd: true,
      isActive: true,
      household: {
        select: {
          householdCode: true,
          apartment: {
            select: {
              code: true,
            },
          },
        },
      },
    },
  },
});

/**
 * Chuẩn hóa bản ghi tạm trú/tạm vắng khớp hợp đồng OpenAPI (`resident.{id,fullName,cccd,householdCode,apartmentCode}`).
 */
function formatTemporaryResidence(record) {
  if (!record) {
    return null;
  }

  const { resident, ...rest } = record;
  return {
    ...rest,
    resident: resident
      ? {
          id: resident.id,
          fullName: resident.fullName,
          cccd: resident.cccd ?? null,
          householdCode: resident.household?.householdCode ?? null,
          apartmentCode: resident.household?.apartment?.code ?? null,
        }
      : null,
  };
}

/**
 * Prisma implementation cho ITemporaryResidenceRepository (bọc transaction đồng bộ residencyStatus).
 */
class PrismaTemporaryResidenceRepository extends ITemporaryResidenceRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async findMany({
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
    search,
    residentId,
    type,
    status,
  } = {}) {
    const where = {};

    if (residentId) {
      where.residentId = residentId;
    }
    if (type) {
      where.type = type;
    }
    if (status) {
      where.status = status;
    }
    if (search && String(search).trim()) {
      const keyword = String(search).trim();
      where.OR = [
        { resident: { fullName: { contains: keyword, mode: 'insensitive' } } },
        {
          resident: {
            household: { apartment: { code: { contains: keyword, mode: 'insensitive' } } },
          },
        },
      ];
    }

    const skip = (page - 1) * limit;
    const [rows, total] = await Promise.all([
      this.prisma.temporaryResidence.findMany({
        where,
        include: TEMPORARY_RESIDENCE_INCLUDE,
        orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.temporaryResidence.count({ where }),
    ]);

    return { items: rows.map(formatTemporaryResidence), total };
  }

  async findById(id) {
    const row = await this.prisma.temporaryResidence.findUnique({
      where: { id },
      include: TEMPORARY_RESIDENCE_INCLUDE,
    });
    return formatTemporaryResidence(row);
  }

  async findActiveByResidentId(residentId) {
    return this.prisma.temporaryResidence.findFirst({
      where: {
        residentId,
        status: 'ACTIVE',
      },
    });
  }

  async createWithResidentSync({
    residentId,
    type,
    startDate,
    endDate = null,
    address,
    reason,
    residencyStatus,
  }) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.temporaryResidence.create({
        data: {
          residentId,
          type,
          startDate,
          endDate,
          address,
          reason,
          status: 'ACTIVE',
        },
        include: TEMPORARY_RESIDENCE_INCLUDE,
      });

      await tx.resident.update({
        where: { id: residentId },
        data: { residencyStatus },
      });

      return formatTemporaryResidence(created);
    });
  }

  async updateWithResidentSync(id, data, residentSync = null) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.temporaryResidence.update({
        where: { id },
        data,
        include: TEMPORARY_RESIDENCE_INCLUDE,
      });

      if (residentSync) {
        await tx.resident.update({
          where: { id: residentSync.residentId },
          data: { residencyStatus: residentSync.residencyStatus },
        });
      }

      return formatTemporaryResidence(updated);
    });
  }

  async findAuthorityExportData({ floor, householdId, residencyStatus } = {}) {
    const householdWhere = {
      status: 'ACTIVE',
      ...(householdId ? { id: householdId } : {}),
      ...(floor !== undefined ? { apartment: { floor } } : {}),
    };

    const rows = await this.prisma.household.findMany({
      where: householdWhere,
      include: {
        apartment: {
          select: {
            id: true,
            code: true,
            floor: true,
            areaSqm: true,
          },
        },
        headResident: {
          select: {
            id: true,
            fullName: true,
            phone: true,
          },
        },
        residents: {
          where: {
            isActive: true,
            ...(residencyStatus ? { residencyStatus } : {}),
          },
          orderBy: [{ fullName: 'asc' }],
        },
      },
      orderBy: [{ householdCode: 'asc' }],
    });

    const households = rows
      .filter((household) => household.residents.length > 0)
      .map((household) => ({
        id: household.id,
        householdCode: household.householdCode,
        status: household.status,
        moveInDate: household.moveInDate,
        moveOutDate: household.moveOutDate,
        apartment: household.apartment,
        headResident: household.headResident,
        memberCount: household.residents.length,
        residents: household.residents.map((resident) => ({
          ...resident,
          isHead: household.headResidentId === resident.id,
          household: {
            id: household.id,
            householdCode: household.householdCode,
            apartmentCode: household.apartment?.code ?? null,
          },
        })),
      }));

    const exportedIds = households.flatMap((household) =>
      household.residents.map((resident) => resident.id)
    );

    let temporaryResidences = [];
    if (exportedIds.length > 0) {
      const tempRows = await this.prisma.temporaryResidence.findMany({
        where: {
          status: 'ACTIVE',
          residentId: { in: exportedIds },
        },
        include: TEMPORARY_RESIDENCE_INCLUDE,
        orderBy: [{ startDate: 'desc' }],
      });
      temporaryResidences = tempRows.map(formatTemporaryResidence);
    }

    return { households, temporaryResidences };
  }
}

module.exports = {
  PrismaTemporaryResidenceRepository,
  TEMPORARY_RESIDENCE_INCLUDE,
  formatTemporaryResidence,
};
