const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  buildPaginationMeta,
} = require('../lib/pagination');
const { PrismaStatsRepository } = require('../repositories/prisma/PrismaStatsRepository');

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
}

module.exports = { StatsService, calcCompletionRate };
