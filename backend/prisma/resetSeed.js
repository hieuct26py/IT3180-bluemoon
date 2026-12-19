const { PrismaClient } = require('@prisma/client');
const { seedDatabase } = require('./seed');

const prisma = new PrismaClient();

/**
 * Xóa toàn bộ dữ liệu 15 bảng trong một transaction theo đúng thứ tự khóa ngoại (Restrict),
 * đồng thời gỡ vòng tham chiếu Household.headResidentId <-> Resident.householdId trước khi xóa.
 */
async function clearAllTables(client = prisma) {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PRODUCTION_RESET !== 'true') {
    throw new Error(
      'Từ chối reset CSDL trên môi trường production (đặt ALLOW_PRODUCTION_RESET=true nếu thực sự cần).'
    );
  }

  return client.$transaction(async (tx) => {
    const payments = await tx.payment.deleteMany();
    const invoiceItems = await tx.invoiceItem.deleteMany();
    const invoices = await tx.invoice.deleteMany();
    const utilityBills = await tx.utilityBill.deleteMany();
    const billingPeriods = await tx.billingPeriod.deleteMany();
    const feeTypes = await tx.feeType.deleteMany();
    const vehicles = await tx.vehicle.deleteMany();
    const temporaryResidences = await tx.temporaryResidence.deleteMany();
    const residentHistories = await tx.residentHistory.deleteMany();

    // Phá vỡ tham chiếu chéo headResidentId -> residents trước khi xóa bảng residents/households
    await tx.household.updateMany({
      where: { headResidentId: { not: null } },
      data: { headResidentId: null },
    });

    const residents = await tx.resident.deleteMany();
    const households = await tx.household.deleteMany();
    const apartments = await tx.apartment.deleteMany();
    const auditLogs = await tx.auditLog.deleteMany();
    const refreshTokens = await tx.refreshToken.deleteMany();
    const users = await tx.user.deleteMany();

    return {
      payments: payments.count,
      invoiceItems: invoiceItems.count,
      invoices: invoices.count,
      utilityBills: utilityBills.count,
      billingPeriods: billingPeriods.count,
      feeTypes: feeTypes.count,
      vehicles: vehicles.count,
      temporaryResidences: temporaryResidences.count,
      residentHistories: residentHistories.count,
      residents: residents.count,
      households: households.count,
      apartments: apartments.count,
      auditLogs: auditLogs.count,
      refreshTokens: refreshTokens.count,
      users: users.count,
    };
  });
}

/**
 * Reset sạch toàn bộ 15 bảng và chạy lại seed dữ liệu mẫu v2.0 cho môi trường demo/QA.
 */
async function resetAndSeedDatabase(client = prisma) {
  console.log('Resetting all 15 BlueMoon tables in foreign-key-safe transaction...');
  const cleared = await clearAllTables(client);
  console.log('Cleared records:', JSON.stringify(cleared));

  const seeded = await seedDatabase(client);
  return { cleared, seeded };
}

if (require.main === module) {
  resetAndSeedDatabase(prisma)
    .catch((error) => {
      console.error('Reset & seed failed:', error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = {
  clearAllTables,
  resetAndSeedDatabase,
};
