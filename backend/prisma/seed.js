const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

/**
 * Seed 3 tài khoản BQT đại diện cho 3 vai trò RBAC (mật khẩu mặc định: BlueMoon@2026).
 * Dùng upsert theo username để chạy lặp lại nhiều lần không phát sinh lỗi trùng.
 */
async function seedUsers(client, passwordHash) {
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

  const usersByUsername = {};
  for (const user of users) {
    usersByUsername[user.username] = await client.user.upsert({
      where: { username: user.username },
      update: {},
      create: {
        ...user,
        passwordHash,
        status: 'ACTIVE',
      },
    });
  }

  return {
    count: users.length,
    usersByUsername,
  };
}

/**
 * Seed dữ liệu nền v1.0 cho Căn hộ, Hộ khẩu và Nhân khẩu (không chứa PII thật).
 * Phủ đủ loại căn hộ (KIOSK, RESIDENTIAL, PENTHOUSE) và trạng thái (OCCUPIED, VACANT).
 */
async function seedApartmentsAndHouseholds(client) {
  const apartmentSeeds = [
    { code: 'K101', floor: 1, areaSqm: 120.0, type: 'KIOSK', status: 'OCCUPIED' },
    { code: '601', floor: 6, areaSqm: 75.5, type: 'RESIDENTIAL', status: 'OCCUPIED' },
    { code: '602', floor: 6, areaSqm: 75.5, type: 'RESIDENTIAL', status: 'VACANT' },
    { code: 'P3001', floor: 30, areaSqm: 185.0, type: 'PENTHOUSE', status: 'OCCUPIED' },
  ];

  const apartmentsByCode = {};
  for (const apt of apartmentSeeds) {
    apartmentsByCode[apt.code] = await client.apartment.upsert({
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
    householdsByCode[hh.householdCode] = await client.household.upsert({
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

    const resident = await client.resident.upsert({
      where: { cccd: residentData.cccd },
      update: {},
      create: {
        ...residentData,
        householdId: household.id,
        isActive: true,
      },
    });

    if (isHead && household.headResidentId !== resident.id) {
      householdsByCode[householdCode] = await client.household.update({
        where: { id: household.id },
        data: { headResidentId: resident.id },
      });
    }
  }

  return {
    apartments: apartmentSeeds.length,
    households: householdSeeds.length,
    residents: residentSeeds.length,
    apartmentsByCode,
    householdsByCode,
  };
}

/**
 * Seed 8 khoản thu (5 khoản v1.0 + 3 khoản thu hộ v2.0 UTILITY_IMPORT).
 * Đơn giá (unitPrice, unit) được tích hợp trực tiếp vào FeeType theo thiết kế 15 bảng.
 */
async function seedFeeTypes(client) {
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
    {
      code: 'UTILITY_ELECTRICITY',
      name: 'Tiền điện thu hộ',
      category: 'UTILITY',
      calculationMethod: 'UTILITY_IMPORT',
      unitPrice: 0,
      unit: 'VND/kWh',
      description: 'Khoản thu hộ tiền điện theo chỉ số công tơ căn hộ (v2.0)',
    },
    {
      code: 'UTILITY_WATER',
      name: 'Tiền nước thu hộ',
      category: 'UTILITY',
      calculationMethod: 'UTILITY_IMPORT',
      unitPrice: 0,
      unit: 'VND/m3',
      description: 'Khoản thu hộ tiền nước theo chỉ số đồng hồ căn hộ (v2.0)',
    },
    {
      code: 'UTILITY_INTERNET',
      name: 'Cước Internet thu hộ',
      category: 'UTILITY',
      calculationMethod: 'UTILITY_IMPORT',
      unitPrice: 0,
      unit: 'VND/tháng',
      description: 'Khoản thu hộ cước Internet cố định theo căn hộ (v2.0)',
    },
  ];

  const feeTypesByCode = {};
  for (const feeType of feeTypes) {
    feeTypesByCode[feeType.code] = await client.feeType.upsert({
      where: { code: feeType.code },
      update: {},
      create: {
        ...feeType,
        isActive: true,
      },
    });
  }

  return {
    count: feeTypes.length,
    feeTypesByCode,
  };
}

/**
 * Seed dữ liệu phương tiện gửi xe (v2.0) phủ MOTORBIKE, CAR và cả xe đã ngừng gửi (isActive=false).
 * Kiểm tra tồn tại theo (householdId, licensePlate) để chạy lặp lại không bị trùng.
 */
async function seedVehicles(client, householdsByCode) {
  const vehicleSeeds = [
    {
      householdCode: 'HK-601',
      licensePlate: '29B1-601.01',
      vehicleType: 'MOTORBIKE',
      isActive: true,
      registeredAt: new Date('2026-01-15'),
      unregisteredAt: null,
    },
    {
      householdCode: 'HK-601',
      licensePlate: '29B1-601.02',
      vehicleType: 'MOTORBIKE',
      isActive: true,
      registeredAt: new Date('2026-02-01'),
      unregisteredAt: null,
    },
    {
      householdCode: 'HK-K101',
      licensePlate: '30K-101.68',
      vehicleType: 'CAR',
      isActive: true,
      registeredAt: new Date('2026-01-10'),
      unregisteredAt: null,
    },
    {
      householdCode: 'HK-P3001',
      licensePlate: '30A-300.01',
      vehicleType: 'CAR',
      isActive: true,
      registeredAt: new Date('2026-01-05'),
      unregisteredAt: null,
    },
    {
      householdCode: 'HK-P3001',
      licensePlate: '29H1-300.99',
      vehicleType: 'MOTORBIKE',
      isActive: false,
      registeredAt: new Date('2026-01-05'),
      unregisteredAt: new Date('2026-09-20'),
    },
  ];

  for (const item of vehicleSeeds) {
    const { householdCode, ...vehicleData } = item;
    const household = householdsByCode[householdCode];

    const existing = await client.vehicle.findFirst({
      where: {
        householdId: household.id,
        licensePlate: vehicleData.licensePlate,
      },
    });

    if (!existing) {
      await client.vehicle.create({
        data: {
          ...vehicleData,
          householdId: household.id,
        },
      });
    }
  }

  return vehicleSeeds.length;
}

/**
 * Seed kỳ thu mẫu 2026-10 và 9 bản ghi UtilityBill (ELECTRICITY, WATER, INTERNET)
 * với đầy đủ 3 trạng thái (PAID, BILLED, IMPORTED).
 */
async function seedBillingPeriodAndUtilityBills(client, apartmentsByCode) {
  const billingPeriod = await client.billingPeriod.upsert({
    where: { code: '2026-10' },
    update: {},
    create: {
      code: '2026-10',
      name: 'Kỳ thu tháng 10/2026',
      year: 2026,
      month: 10,
      dueDate: new Date('2026-10-25'),
      status: 'OPEN',
    },
  });

  const utilitySeeds = [
    // Căn hộ 601 — đã thanh toán đủ
    {
      apartmentCode: '601',
      utilityType: 'ELECTRICITY',
      oldIndex: 1240,
      newIndex: 1420,
      amount: 540000,
      status: 'PAID',
    },
    {
      apartmentCode: '601',
      utilityType: 'WATER',
      oldIndex: 85,
      newIndex: 101,
      amount: 160000,
      status: 'PAID',
    },
    {
      apartmentCode: '601',
      utilityType: 'INTERNET',
      oldIndex: null,
      newIndex: null,
      amount: 220000,
      status: 'PAID',
    },
    // Ki-ốt K101 — đã ghép vào hóa đơn kỳ 2026-10
    {
      apartmentCode: 'K101',
      utilityType: 'ELECTRICITY',
      oldIndex: 3100,
      newIndex: 3450,
      amount: 1120000,
      status: 'BILLED',
    },
    {
      apartmentCode: 'K101',
      utilityType: 'WATER',
      oldIndex: 140,
      newIndex: 165,
      amount: 275000,
      status: 'BILLED',
    },
    {
      apartmentCode: 'K101',
      utilityType: 'INTERNET',
      oldIndex: null,
      newIndex: null,
      amount: 350000,
      status: 'BILLED',
    },
    // Penthouse P3001 — mới import chỉ số, chưa ghép vào hóa đơn
    {
      apartmentCode: 'P3001',
      utilityType: 'ELECTRICITY',
      oldIndex: 2500,
      newIndex: 2760,
      amount: 810000,
      status: 'IMPORTED',
    },
    {
      apartmentCode: 'P3001',
      utilityType: 'WATER',
      oldIndex: 110,
      newIndex: 128,
      amount: 198000,
      status: 'IMPORTED',
    },
    {
      apartmentCode: 'P3001',
      utilityType: 'INTERNET',
      oldIndex: null,
      newIndex: null,
      amount: 250000,
      status: 'IMPORTED',
    },
  ];

  for (const bill of utilitySeeds) {
    const { apartmentCode, ...billData } = bill;
    const apartment = apartmentsByCode[apartmentCode];

    await client.utilityBill.upsert({
      where: {
        billingPeriodId_apartmentId_utilityType: {
          billingPeriodId: billingPeriod.id,
          apartmentId: apartment.id,
          utilityType: billData.utilityType,
        },
      },
      update: {},
      create: {
        billingPeriodId: billingPeriod.id,
        apartmentId: apartment.id,
        ...billData,
      },
    });
  }

  return {
    billingPeriod,
    utilityBillCount: utilitySeeds.length,
  };
}

/**
 * Seed 3 hóa đơn mẫu kỳ 2026-10 (PAID, PARTIAL, UNPAID) kèm snapshot InvoiceItem
 * và 3 phiếu thu Payment (bao gồm 1 phiếu đóng góp quỹ tự nguyện VOLUNTARY).
 */
async function seedInvoicesAndPayments(
  client,
  { billingPeriod, householdsByCode, feeTypesByCode, usersByUsername }
) {
  const buildItem = (feeCode, quantity, unitPriceOverride = null, note = null) => {
    const feeType = feeTypesByCode[feeCode];
    const unitPrice = unitPriceOverride !== null ? unitPriceOverride : feeType.unitPrice;
    return {
      feeTypeId: feeType.id,
      feeName: feeType.name,
      quantity,
      unitPrice,
      amount: Math.round(quantity * unitPrice),
      note,
    };
  };

  const invoiceSpecs = [
    {
      householdCode: 'HK-601',
      paidAmount: 1966000,
      status: 'PAID',
      items: [
        buildItem('SERVICE_FEE', 75.5, null, '75.5 VND/m2'),
        buildItem('MANAGEMENT_FEE', 75.5, null, '75.5 VND/m2'),
        buildItem('PARKING_MOTORBIKE', 2, null, '2 xe máy đang hoạt động'),
        buildItem('UTILITY_ELECTRICITY', 180, 3000, 'Chỉ số 1240 -> 1420 kWh'),
        buildItem('UTILITY_WATER', 16, 10000, 'Chỉ số 85 -> 101 m3'),
        buildItem('UTILITY_INTERNET', 1, 220000, 'Gói cước tháng 10/2026'),
      ],
    },
    {
      householdCode: 'HK-K101',
      paidAmount: 2000000,
      status: 'PARTIAL',
      items: [
        buildItem('SERVICE_FEE', 120, null, '120 VND/m2'),
        buildItem('MANAGEMENT_FEE', 120, null, '120 VND/m2'),
        buildItem('PARKING_CAR', 1, null, '1 ô tô đang hoạt động'),
        buildItem('UTILITY_ELECTRICITY', 350, 3200, 'Chỉ số 3100 -> 3450 kWh'),
        buildItem('UTILITY_WATER', 25, 11000, 'Chỉ số 140 -> 165 m3'),
        buildItem('UTILITY_INTERNET', 1, 350000, 'Gói cước ki-ốt tháng 10/2026'),
      ],
    },
    {
      householdCode: 'HK-P3001',
      paidAmount: 0,
      status: 'UNPAID',
      items: [
        buildItem('SERVICE_FEE', 185, null, '185 VND/m2'),
        buildItem('MANAGEMENT_FEE', 185, null, '185 VND/m2'),
        buildItem('PARKING_CAR', 1, null, '1 ô tô đang hoạt động'),
      ],
    },
  ];

  const invoicesByCode = {};
  for (const spec of invoiceSpecs) {
    const household = householdsByCode[spec.householdCode];
    const invoiceCode = `INV-${billingPeriod.code}-${spec.householdCode}`;
    const totalAmount = spec.items.reduce((sum, item) => sum + item.amount, 0);

    let invoice = await client.invoice.findUnique({
      where: { invoiceCode },
    });

    if (!invoice) {
      invoice = await client.invoice.create({
        data: {
          invoiceCode,
          billingPeriodId: billingPeriod.id,
          householdId: household.id,
          totalAmount,
          paidAmount: spec.paidAmount,
          status: spec.status,
          dueDate: billingPeriod.dueDate,
          items: {
            create: spec.items,
          },
        },
      });
    }

    invoicesByCode[invoiceCode] = invoice;
  }

  const accountant = usersByUsername.accountant;
  const paymentSpecs = [
    {
      receiptCode: 'PT-2026-10-001',
      idempotencyKey: 'seed-payment-2026-10-hk-601',
      householdId: householdsByCode['HK-601'].id,
      invoiceId: invoicesByCode['INV-2026-10-HK-601'].id,
      feeTypeId: null,
      payerName: 'Nguyễn Văn An',
      amount: 1966000,
      method: 'BANK_TRANSFER',
      paymentDate: new Date('2026-10-12T09:15:00+07:00'),
      status: 'COMPLETED',
    },
    {
      receiptCode: 'PT-2026-10-002',
      idempotencyKey: 'seed-payment-2026-10-hk-k101',
      householdId: householdsByCode['HK-K101'].id,
      invoiceId: invoicesByCode['INV-2026-10-HK-K101'].id,
      feeTypeId: null,
      payerName: 'Trần Thị Bình',
      amount: 2000000,
      method: 'CASH',
      paymentDate: new Date('2026-10-15T14:30:00+07:00'),
      status: 'COMPLETED',
    },
    {
      receiptCode: 'PT-2026-10-VOL-001',
      idempotencyKey: 'seed-payment-2026-10-vol-hk-601',
      householdId: householdsByCode['HK-601'].id,
      invoiceId: null,
      feeTypeId: feeTypesByCode.VOLUNTARY_POOR_FUND.id,
      payerName: 'Nguyễn Văn An',
      amount: 500000,
      method: 'BANK_TRANSFER',
      paymentDate: new Date('2026-10-16T10:00:00+07:00'),
      status: 'COMPLETED',
    },
  ];

  for (const payment of paymentSpecs) {
    await client.payment.upsert({
      where: { receiptCode: payment.receiptCode },
      update: {},
      create: {
        ...payment,
        collectedById: accountant.id,
      },
    });
  }

  return {
    invoiceCount: invoiceSpecs.length,
    paymentCount: paymentSpecs.length,
  };
}

/**
 * Hàm tổng hợp seed toàn bộ dữ liệu mẫu BlueMoon (v1.0 + v2.0) theo cơ chế idempotent.
 */
async function seedDatabase(client = prisma) {
  console.log('Seeding BlueMoon v2.0 data...');

  const passwordHash = await bcrypt.hash('BlueMoon@2026', 10);
  const { count: userCount, usersByUsername } = await seedUsers(client, passwordHash);
  const residency = await seedApartmentsAndHouseholds(client);
  const { count: feeTypeCount, feeTypesByCode } = await seedFeeTypes(client);
  const vehicleCount = await seedVehicles(client, residency.householdsByCode);
  const { billingPeriod, utilityBillCount } = await seedBillingPeriodAndUtilityBills(
    client,
    residency.apartmentsByCode
  );
  const { invoiceCount, paymentCount } = await seedInvoicesAndPayments(client, {
    billingPeriod,
    householdsByCode: residency.householdsByCode,
    feeTypesByCode,
    usersByUsername,
  });

  const summary = {
    users: userCount,
    apartments: residency.apartments,
    households: residency.households,
    residents: residency.residents,
    feeTypes: feeTypeCount,
    vehicles: vehicleCount,
    billingPeriods: 1,
    utilityBills: utilityBillCount,
    invoices: invoiceCount,
    payments: paymentCount,
  };

  console.log(
    `Seed v2.0 completed: ${summary.users} users, ${summary.apartments} apartments, ` +
      `${summary.households} households, ${summary.residents} residents, ` +
      `${summary.feeTypes} feeTypes, ${summary.vehicles} vehicles, ` +
      `${summary.billingPeriods} billingPeriod (${billingPeriod.code}), ` +
      `${summary.utilityBills} utilityBills, ${summary.invoices} invoices, ${summary.payments} payments.`
  );

  return summary;
}

if (require.main === module) {
  seedDatabase(prisma)
    .catch((error) => {
      console.error('Seed failed:', error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = {
  seedDatabase,
};
