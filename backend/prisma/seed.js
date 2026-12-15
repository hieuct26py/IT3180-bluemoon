const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

/**
 * Seed 3 tài khoản BQT đại diện cho 3 vai trò RBAC (mật khẩu mặc định: BlueMoon@2026).
 * Dùng upsert theo username để chạy lặp lại nhiều lần không phát sinh lỗi trùng.
 */
async function seedUsers(passwordHash) {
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

  for (const user of users) {
    await prisma.user.upsert({
      where: { username: user.username },
      update: {},
      create: {
        ...user,
        passwordHash,
        status: 'ACTIVE',
      },
    });
  }

  return users.length;
}

/**
 * Seed dữ liệu nền v1.0 cho Căn hộ, Hộ khẩu và Nhân khẩu (không chứa PII thật).
 * Phủ đủ loại căn hộ (KIOSK, RESIDENTIAL, PENTHOUSE) và trạng thái (OCCUPIED, VACANT).
 */
async function seedApartmentsAndHouseholds() {
  const apartmentSeeds = [
    { code: 'K101', floor: 1, areaSqm: 120.0, type: 'KIOSK', status: 'OCCUPIED' },
    { code: '601', floor: 6, areaSqm: 75.5, type: 'RESIDENTIAL', status: 'OCCUPIED' },
    { code: '602', floor: 6, areaSqm: 75.5, type: 'RESIDENTIAL', status: 'VACANT' },
    { code: 'P3001', floor: 30, areaSqm: 185.0, type: 'PENTHOUSE', status: 'OCCUPIED' },
  ];

  const apartmentsByCode = {};
  for (const apt of apartmentSeeds) {
    apartmentsByCode[apt.code] = await prisma.apartment.upsert({
      where: { code: apt.code },
      update: {},
      create: apt,
    });
  }

  const householdSeeds = [
    { householdCode: 'HK-K101', apartmentCode: 'K101', moveInDate: new Date('2026-01-01') },
    { householdCode: 'HK-601', apartmentCode: '601', moveInDate: new Date('2026-01-01') },
    { householdCode: 'HK-P3001', apartmentCode: 'P3001', moveInDate: new Date('2026-01-01') },
  ];

  const householdsByCode = {};
  for (const hh of householdSeeds) {
    householdsByCode[hh.householdCode] = await prisma.household.upsert({
      where: { householdCode: hh.householdCode },
      update: {},
      create: {
        householdCode: hh.householdCode,
        apartmentId: apartmentsByCode[hh.apartmentCode].id,
        status: 'ACTIVE',
        moveInDate: hh.moveInDate,
      },
    });
  }

  const residentSeeds = [
    {
      householdCode: 'HK-601',
      isHead: true,
      fullName: 'Nguyễn Văn An',
      cccd: '001090000001',
      dateOfBirth: new Date('1990-05-15'),
      gender: 'MALE',
      phone: '0911111111',
      relationshipToHead: 'Chủ hộ',
      residencyStatus: 'PERMANENT',
    },
    {
      householdCode: 'HK-601',
      isHead: false,
      fullName: 'Lê Thị Dung',
      cccd: '001094000004',
      dateOfBirth: new Date('1994-03-10'),
      gender: 'FEMALE',
      phone: '0911111112',
      relationshipToHead: 'Vợ',
      residencyStatus: 'PERMANENT',
    },
    {
      householdCode: 'HK-K101',
      isHead: true,
      fullName: 'Trần Thị Bình',
      cccd: '001092000002',
      dateOfBirth: new Date('1992-08-20'),
      gender: 'FEMALE',
      phone: '0922222222',
      relationshipToHead: 'Chủ hộ',
      residencyStatus: 'PERMANENT',
    },
    {
      householdCode: 'HK-P3001',
      isHead: true,
      fullName: 'Phạm Minh Cường',
      cccd: '001085000003',
      dateOfBirth: new Date('1985-11-25'),
      gender: 'MALE',
      phone: '0933333333',
      relationshipToHead: 'Chủ hộ',
      residencyStatus: 'PERMANENT',
    },
  ];

  for (const item of residentSeeds) {
    const { householdCode, isHead, ...residentData } = item;
    const household = householdsByCode[householdCode];

    const resident = await prisma.resident.upsert({
      where: { cccd: residentData.cccd },
      update: {},
      create: {
        ...residentData,
        householdId: household.id,
        isActive: true,
      },
    });

    if (isHead && household.headResidentId !== resident.id) {
      await prisma.household.update({
        where: { id: household.id },
        data: { headResidentId: resident.id },
      });
    }
  }

  return {
    apartments: apartmentSeeds.length,
    households: householdSeeds.length,
    residents: residentSeeds.length,
  };
}

/**
 * Seed 5 khoản thu nền v1.0 (MANDATORY, PARKING, VOLUNTARY).
 * Đơn giá (unitPrice, unit) được tích hợp trực tiếp vào FeeType theo thiết kế 15 bảng.
 */
async function seedFeeTypes() {
  const feeTypes = [
    {
      code: 'SERVICE_FEE',
      name: 'Phí dịch vụ chung cư',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 5000,
      unit: 'VND/m2',
      description: 'Phí vệ sinh, bảo dưỡng khu vực chung, an ninh (2.500 - 16.500đ/m2)',
    },
    {
      code: 'MANAGEMENT_FEE',
      name: 'Phí quản lý chung cư',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 7000,
      unit: 'VND/m2',
      description: 'Phí quản lý vận hành tòa nhà BlueMoon (>= 7.000đ/m2)',
    },
    {
      code: 'PARKING_MOTORBIKE',
      name: 'Phí gửi xe máy',
      category: 'PARKING',
      calculationMethod: 'PER_VEHICLE',
      unitPrice: 70000,
      unit: 'VND/xe/tháng',
      description: 'Phí gửi xe máy hàng tháng',
    },
    {
      code: 'PARKING_CAR',
      name: 'Phí gửi ô tô',
      category: 'PARKING',
      calculationMethod: 'PER_VEHICLE',
      unitPrice: 1200000,
      unit: 'VND/xe/tháng',
      description: 'Phí gửi ô tô hàng tháng',
    },
    {
      code: 'VOLUNTARY_POOR_FUND',
      name: 'Quỹ vì người nghèo',
      category: 'VOLUNTARY',
      calculationMethod: 'VOLUNTARY',
      unitPrice: 0,
      unit: 'VND',
      description: 'Đóng góp tự nguyện theo đợt',
    },
  ];

  for (const feeType of feeTypes) {
    await prisma.feeType.upsert({
      where: { code: feeType.code },
      update: {},
      create: {
        ...feeType,
        isActive: true,
      },
    });
  }

  return feeTypes.length;
}

async function main() {
  console.log('Seeding BlueMoon v1.0 baseline data...');

  const passwordHash = await bcrypt.hash('BlueMoon@2026', 10);
  const userCount = await seedUsers(passwordHash);
  const residencyCounts = await seedApartmentsAndHouseholds();
  const feeTypeCount = await seedFeeTypes();

  // Ghi chú: Dữ liệu mẫu mở rộng v2.0 (Vehicle, UtilityBill) sẽ được bổ sung ở Sprint 2.
  console.log(
    `Seed v1.0 completed: ${userCount} users, ${residencyCounts.apartments} apartments, ` +
      `${residencyCounts.households} households, ${residencyCounts.residents} residents, ` +
      `${feeTypeCount} feeTypes.`
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
