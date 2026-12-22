const { AppError } = require('../middlewares/errorHandler');
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  buildPaginationMeta,
} = require('../lib/pagination');
const { PrismaStatsRepository } = require('../repositories/prisma/PrismaStatsRepository');

const UTILITY_TYPES = ['ELECTRICITY', 'WATER', 'INTERNET'];
const UTILITY_STATUSES = ['IMPORTED', 'BILLED', 'PAID'];

function calcCompletionRate(collected, due) {
  if (!due || due <= 0) {
    return 0;
  }
  return Math.round((collected / due) * 1000) / 10;
}

/**
 * Nghiệp vụ Thống kê Dashboard KPI, theo kỳ, quỹ tự nguyện & tra cứu công nợ (FR-17..FR-19).
 */
class StatsService {
  constructor({ statsRepository = new PrismaStatsRepository() } = {}) {
    this.statsRepository = statsRepository;
  }

  async getDashboardStats() {
    const {
      apartmentGroups = [],
      activeHouseholds = 0,
      activeResidents = 0,
      activeVehicles = 0,
      invoiceAggregate,
      voluntaryPaymentAggregate,
      latestPeriod,
      latestPeriodAggregate,
    } = await this.statsRepository.getDashboardAggregates();

    let occupiedApartments = 0;
    let vacantApartments = 0;
    for (const group of apartmentGroups) {
      const count = Number(group?._count?.id || 0);
      if (group.status === 'OCCUPIED') {
        occupiedApartments += count;
      } else if (group.status === 'VACANT') {
        vacantApartments += count;
      }
    }

    const totalApartments = occupiedApartments + vacantApartments;
    const totalDue = Number(invoiceAggregate?._sum?.totalAmount || 0);
    const totalCollected = Number(invoiceAggregate?._sum?.paidAmount || 0);
    const totalOutstanding = Math.max(0, totalDue - totalCollected);
    const voluntaryTotal = Number(voluntaryPaymentAggregate?._sum?.amount || 0);

    const latestTotalDue = Number(latestPeriodAggregate?._sum?.totalAmount || 0);
    const latestTotalCollected = Number(latestPeriodAggregate?._sum?.paidAmount || 0);
    const latestCompletionRate = calcCompletionRate(latestTotalCollected, latestTotalDue);

    return {
      totalApartments,
      occupiedApartments,
      vacantApartments,
      activeHouseholds,
      activeResidents,
      activeVehicles,
      totalDue,
      totalCollected,
      totalOutstanding,
      completionRate: latestPeriod
        ? latestCompletionRate
        : calcCompletionRate(totalCollected, totalDue),
      latestPeriod: latestPeriod
        ? {
            ...latestPeriod,
            totalDue: latestTotalDue,
            totalCollected: latestTotalCollected,
            totalOutstanding: Math.max(0, latestTotalDue - latestTotalCollected),
            completionRate: latestCompletionRate,
          }
        : null,
      voluntaryTotal,
    };
  }

  async getStatsByPeriod(filters = {}) {
    const periods = await this.statsRepository.getPeriodStats({
      year: filters.year,
    });

    const items = periods.map((period) => {
      const invoices = period.invoices || [];
      let totalDue = 0;
      let totalCollected = 0;
      let paidInvoiceCount = 0;

      for (const invoice of invoices) {
        totalDue += Number(invoice.totalAmount || 0);
        totalCollected += Number(invoice.paidAmount || 0);
        if (invoice.status === 'PAID') {
          paidInvoiceCount += 1;
        }
      }

      const totalOutstanding = Math.max(0, totalDue - totalCollected);

      return {
        billingPeriodId: period.id,
        code: period.code,
        name: period.name,
        year: period.year,
        month: period.month,
        status: period.status,
        dueDate: period.dueDate,
        invoiceCount: invoices.length,
        paidInvoiceCount,
        totalDue,
        totalCollected,
        totalOutstanding,
        completionRate: calcCompletionRate(totalCollected, totalDue),
      };
    });

    return { periods: items };
  }

  async getVoluntaryStats(filters = {}) {
    const { feeTypes = [], payments = [] } = await this.statsRepository.getVoluntaryStats({
      from: filters.from,
      to: filters.to,
      feeTypeId: filters.feeTypeId,
    });

    const statsMap = new Map();
    for (const feeType of feeTypes) {
      statsMap.set(feeType.id, {
        feeTypeId: feeType.id,
        code: feeType.code,
        name: feeType.name,
        isActive: feeType.isActive,
        description: feeType.description ?? null,
        totalAmount: 0,
        contributionCount: 0,
        householdIds: new Set(),
      });
    }

    let totalAmount = 0;
    let totalContributions = 0;

    for (const payment of payments) {
      const amount = Number(payment.amount || 0);
      totalAmount += amount;
      totalContributions += 1;

      const entry = statsMap.get(payment.feeTypeId);
      if (entry) {
        entry.totalAmount += amount;
        entry.contributionCount += 1;
        if (payment.householdId) {
          entry.householdIds.add(payment.householdId);
        }
      }
    }

    const campaigns = Array.from(statsMap.values()).map(({ householdIds, ...rest }) => ({
      ...rest,
      participatingHouseholds: householdIds.size,
    }));

    return {
      totalAmount,
      totalContributions,
      campaigns,
    };
  }

  async getDebtors(filters = {}) {
    const safePage = Math.max(1, Number(filters.page) || DEFAULT_PAGE);
    const safeLimit = Math.min(Math.max(1, Number(filters.limit) || DEFAULT_LIMIT), MAX_LIMIT);
    const normalizedSearch =
      filters.search && String(filters.search).trim() ? String(filters.search).trim() : undefined;

    const { items, total } = await this.statsRepository.findDebtors({
      ...filters,
      search: normalizedSearch,
      page: safePage,
      limit: safeLimit,
    });

    const formatted = items.map((invoice) => ({
      ...invoice,
      remainingAmount: Math.max(
        0,
        Number(invoice.totalAmount || 0) - Number(invoice.paidAmount || 0)
      ),
    }));

    return {
      items: formatted,
      meta: buildPaginationMeta(total, safePage, safeLimit),
    };
  }

  /**
   * Thống kê tổng hợp v2.0 (FR-24): tách bạch doanh thu gửi xe BQT với bảng đối soát thu hộ Điện - Nước - Internet.
   */
  async getV2Summary({ billingPeriodId } = {}) {
    const data = await this.statsRepository.getV2SummaryData({ billingPeriodId });
    if (billingPeriodId && !data) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy kỳ thu yêu cầu.');
    }

    const {
      billingPeriod = null,
      vehicleGroups = [],
      parkingInvoiceItems = [],
      utilityBills = [],
    } = data || {};

    let motorbikeCount = 0;
    let carCount = 0;
    for (const group of vehicleGroups) {
      const count = Number(group?._count?.id || 0);
      if (group.vehicleType === 'MOTORBIKE') {
        motorbikeCount += count;
      } else if (group.vehicleType === 'CAR') {
        carCount += count;
      }
    }

    let parkingTotalDue = 0;
    let parkingTotalCollected = 0;
    for (const item of parkingInvoiceItems) {
      const amount = Number(item?.amount || 0);
      parkingTotalDue += amount;

      const invoice = item?.invoice;
      if (!invoice) {
        continue;
      }
      const invTotal = Number(invoice.totalAmount || 0);
      const invPaid = Number(invoice.paidAmount || 0);

      if (invoice.status === 'PAID' || (invTotal > 0 && invPaid >= invTotal)) {
        parkingTotalCollected += amount;
      } else if (invPaid > 0 && invTotal > 0) {
        parkingTotalCollected += Math.min(amount, Math.round(amount * (invPaid / invTotal)));
      }
    }

    const parkingTotalOutstanding = Math.max(0, parkingTotalDue - parkingTotalCollected);

    const byTypeMap = new Map(
      UTILITY_TYPES.map((utilityType) => [
        utilityType,
        {
          utilityType,
          count: 0,
          totalAmount: 0,
          importedCount: 0,
          importedAmount: 0,
          billedCount: 0,
          billedAmount: 0,
          paidCount: 0,
          paidAmount: 0,
        },
      ])
    );

    const byStatusMap = new Map(
      UTILITY_STATUSES.map((status) => [status, { status, count: 0, totalAmount: 0 }])
    );

    let utilityTotalAmount = 0;
    const items = utilityBills.map((bill) => {
      const amount = Number(bill.amount || 0);
      utilityTotalAmount += amount;

      const typeEntry = byTypeMap.get(bill.utilityType);
      if (typeEntry) {
        typeEntry.count += 1;
        typeEntry.totalAmount += amount;
        if (bill.status === 'IMPORTED') {
          typeEntry.importedCount += 1;
          typeEntry.importedAmount += amount;
        } else if (bill.status === 'BILLED') {
          typeEntry.billedCount += 1;
          typeEntry.billedAmount += amount;
        } else if (bill.status === 'PAID') {
          typeEntry.paidCount += 1;
          typeEntry.paidAmount += amount;
        }
      }

      const statusEntry = byStatusMap.get(bill.status);
      if (statusEntry) {
        statusEntry.count += 1;
        statusEntry.totalAmount += amount;
      }

      return {
        id: bill.id,
        billingPeriodId: bill.billingPeriodId,
        billingPeriodCode: bill.billingPeriod?.code ?? null,
        apartmentId: bill.apartmentId,
        apartmentCode: bill.apartment?.code ?? null,
        floor: bill.apartment?.floor ?? null,
        utilityType: bill.utilityType,
        oldIndex: bill.oldIndex ?? null,
        newIndex: bill.newIndex ?? null,
        amount,
        status: bill.status,
      };
    });

    return {
      billingPeriod,
      parking: {
        activeVehicles: motorbikeCount + carCount,
        motorbikeCount,
        carCount,
        totalDue: parkingTotalDue,
        totalCollected: parkingTotalCollected,
        totalOutstanding: parkingTotalOutstanding,
      },
      utilities: {
        totalAmount: utilityTotalAmount,
        totalCount: utilityBills.length,
        byType: Array.from(byTypeMap.values()),
        byStatus: Array.from(byStatusMap.values()),
      },
      items,
    };
  }
}

module.exports = { StatsService, calcCompletionRate };
