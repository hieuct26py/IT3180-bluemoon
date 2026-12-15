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

  // 2. Seed Apartments, Households & Head Residents
  const apt101 = await prisma.apartment.upsert({
    where: { code: 'K101' },
    update: {},
    create: {
      code: 'K101',
      floor: 1,
      areaSqm: 120.0,
      type: 'KIOSK',
      status: 'OCCUPIED',
    },
  });

  const apt601 = await prisma.apartment.upsert({
    where: { code: '601' },
    update: {},
    create: {
      code: '601',
      floor: 6,
      areaSqm: 75.5,
      type: 'RESIDENTIAL',
      status: 'OCCUPIED',
    },
  });

  const hh1 = await prisma.household.upsert({
    where: { householdCode: 'HK-601' },
    update: {},
    create: {
      householdCode: 'HK-601',
      apartmentId: apt601.id,
      moveInDate: new Date('2026-01-01'),
    },
  });

  const hh2 = await prisma.household.upsert({
    where: { householdCode: 'HK-K101' },
    update: {},
    create: {
      householdCode: 'HK-K101',
      apartmentId: apt101.id,
      moveInDate: new Date('2026-01-01'),
    },
  });

  const head1 = await prisma.resident.upsert({
    where: { cccd: '001090000001' },
    update: {},
    create: {
      householdId: hh1.id,
      fullName: 'Nguyễn Văn An',
      cccd: '001090000001',
      dateOfBirth: new Date('1990-05-15'),
      gender: 'MALE',
      phone: '0911111111',
      relationshipToHead: 'Chủ hộ',
      residencyStatus: 'PERMANENT',
    },
  });

  const head2 = await prisma.resident.upsert({
    where: { cccd: '001092000002' },
    update: {},
    create: {
      householdId: hh2.id,
      fullName: 'Trần Thị Bình',
      cccd: '001092000002',
      dateOfBirth: new Date('1992-08-20'),
      gender: 'FEMALE',
      phone: '0922222222',
      relationshipToHead: 'Chủ hộ',
      residencyStatus: 'PERMANENT',
    },
  });

  if (!hh1.headResidentId) {
    await prisma.household.update({
      where: { id: hh1.id },
      data: { headResidentId: head1.id },
    });
  }

  if (!hh2.headResidentId) {
    await prisma.household.update({
      where: { id: hh2.id },
      data: { headResidentId: head2.id },
    });
  }

  // 3. Seed FeeTypes (unitPrice & unit tích hợp trực tiếp, quỹ tự nguyện category = VOLUNTARY)
  await prisma.feeType.upsert({
    where: { code: 'SERVICE_FEE' },
    update: {},
    create: {
      code: 'SERVICE_FEE',
      name: 'Phí dịch vụ chung cư',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 5000,
      unit: 'VND/m2',
      description: 'Phí vệ sinh, bảo dưỡng khu vực chung, an ninh (2.500 - 16.500đ/m2)',
    },
  });

  await prisma.feeType.upsert({
    where: { code: 'MANAGEMENT_FEE' },
    update: {},
    create: {
      code: 'MANAGEMENT_FEE',
      name: 'Phí quản lý chung cư',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 7000,
      unit: 'VND/m2',
      description: 'Phí quản lý vận hành tòa nhà BlueMoon (>= 7.000đ/m2)',
    },
  });

  await prisma.feeType.upsert({
    where: { code: 'PARKING_MOTORBIKE' },
    update: {},
    create: {
      code: 'PARKING_MOTORBIKE',
      name: 'Phí gửi xe máy',
      category: 'PARKING',
      calculationMethod: 'PER_VEHICLE',
      unitPrice: 70000,
      unit: 'VND/xe/tháng',
      description: 'Phí gửi xe máy hàng tháng',
    },
  });

  await prisma.feeType.upsert({
    where: { code: 'PARKING_CAR' },
    update: {},
    create: {
      code: 'PARKING_CAR',
      name: 'Phí gửi ô tô',
      category: 'PARKING',
      calculationMethod: 'PER_VEHICLE',
      unitPrice: 1200000,
      unit: 'VND/xe/tháng',
      description: 'Phí gửi ô tô hàng tháng',
    },
  });

  await prisma.feeType.upsert({
    where: { code: 'VOLUNTARY_POOR_FUND' },
    update: {},
    create: {
      code: 'VOLUNTARY_POOR_FUND',
      name: 'Quỹ vì người nghèo',
      category: 'VOLUNTARY',
      calculationMethod: 'VOLUNTARY',
      unitPrice: 0,
      unit: 'VND',
      description: 'Đóng góp tự nguyện theo đợt',
    },
  });

  // 4. Seed Sample Vehicle (v2.0)
  const existingVehicle = await prisma.vehicle.findFirst({
    where: { householdId: hh1.id, licensePlate: '29A1-12345' },
  });
  if (!existingVehicle) {
    await prisma.vehicle.create({
      data: {
        householdId: hh1.id,
        licensePlate: '29A1-12345',
        vehicleType: 'MOTORBIKE',
        registeredAt: new Date('2026-01-01'),
      },
    });
  }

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
