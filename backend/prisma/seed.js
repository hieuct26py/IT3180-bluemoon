const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding BlueMoon database...');

  const passwordHash = await bcrypt.hash('BlueMoon@2026', 10);

  // 1. Seed Users (3 RBAC roles)
  const users = [
    {
      username: 'admin',
      email: 'admin@bluemoon.local',
      fullName: 'Trưởng Ban Quản Trị',
      role: 'ADMIN',
      phone: '0900000001',
    },
    {
      username: 'accountant',
      email: 'accountant@bluemoon.local',
      fullName: 'Kế Toán BQT',
      role: 'ACCOUNTANT',
      phone: '0900000002',
    },
    {
      username: 'staff',
      email: 'staff@bluemoon.local',
      fullName: 'Cán Bộ Hành Chính',
      role: 'STAFF',
      phone: '0900000003',
    },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: {
        ...u,
        passwordHash,
      },
    });
  }

  // 2. Seed Apartments & Households
  const apt101 = await prisma.apartment.upsert({
    where: { code: 'A101' },
    update: {},
    create: {
      code: 'A101',
      floor: 1,
      areaM2: 120.0,
      type: 'KIOSK',
      status: 'OCCUPIED',
    },
  });

  const apt601 = await prisma.apartment.upsert({
    where: { code: 'A601' },
    update: {},
    create: {
      code: 'A601',
      floor: 6,
      areaM2: 75.5,
      type: 'RESIDENTIAL',
      status: 'OCCUPIED',
    },
  });

  const hh1 = await prisma.household.upsert({
    where: { householdCode: 'HK-A601' },
    update: {},
    create: {
      householdCode: 'HK-A601',
      apartmentId: apt601.id,
      headName: 'Nguyễn Văn An',
      phone: '0911111111',
    },
  });

  await prisma.household.upsert({
    where: { householdCode: 'HK-A101' },
    update: {},
    create: {
      householdCode: 'HK-A101',
      apartmentId: apt101.id,
      headName: 'Trần Thị Bình',
      phone: '0922222222',
    },
  });

  // 3. Seed FeeTypes & FeeRates
  const serviceFee = await prisma.feeType.upsert({
    where: { code: 'SERVICE_FEE' },
    update: {},
    create: {
      code: 'SERVICE_FEE',
      name: 'Phí dịch vụ chung cư',
      category: 'SERVICE',
      isMandatory: true,
      isPerM2: true,
      description: 'Phí vệ sinh, bảo dưỡng khu vực chung, an ninh (2.500 - 16.500đ/m2)',
    },
  });

  const managementFee = await prisma.feeType.upsert({
    where: { code: 'MANAGEMENT_FEE' },
    update: {},
    create: {
      code: 'MANAGEMENT_FEE',
      name: 'Phí quản lý chung cư',
      category: 'MANAGEMENT',
      isMandatory: true,
      isPerM2: true,
      description: 'Phí quản lý vận hành tòa nhà BlueMoon (>= 7.000đ/m2)',
    },
  });

  await prisma.feeType.upsert({
    where: { code: 'VOLUNTARY_POOR_FUND' },
    update: {},
    create: {
      code: 'VOLUNTARY_POOR_FUND',
      name: 'Quỹ vì người nghèo',
      category: 'VOLUNTARY',
      isMandatory: false,
      isPerM2: false,
      description: 'Đóng góp tự nguyện theo đợt',
    },
  });

  const existingServiceRates = await prisma.feeRate.count({ where: { feeTypeId: serviceFee.id } });
  if (existingServiceRates === 0) {
    await prisma.feeRate.create({
      data: {
        feeTypeId: serviceFee.id,
        unitPrice: 5000,
        unit: 'VND/m2',
        effectiveFrom: new Date('2026-01-01'),
        note: 'Đơn giá mặc định 2026',
      },
    });
  }

  const existingMgmtRates = await prisma.feeRate.count({ where: { feeTypeId: managementFee.id } });
  if (existingMgmtRates === 0) {
    await prisma.feeRate.create({
      data: {
        feeTypeId: managementFee.id,
        unitPrice: 7000,
        unit: 'VND/m2',
        effectiveFrom: new Date('2026-01-01'),
        note: 'Đơn giá quản lý tối thiểu BlueMoon',
      },
    });
  }

  // 4. Seed Sample Vehicle (v2.0)
  await prisma.vehicle.upsert({
    where: { licensePlate: '29A1-12345' },
    update: {},
    create: {
      householdId: hh1.id,
      licensePlate: '29A1-12345',
      type: 'MOTORBIKE',
      brand: 'Honda Vision',
      color: 'Trắng',
    },
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
