/**
 * IT-RES: Căn hộ, Hộ khẩu, Nhân khẩu, Tạm trú/Tạm vắng và xuất dữ liệu cư trú (US-11 → US-24).
 * Seed: căn 601 (hộ HK-601: Nguyễn Văn An chủ hộ, Lê Thị Dung), K101 (HK-K101), P3001 (HK-P3001), 602 trống.
 */
const request = require('supertest');
const { createApp } = require('../../src/app');
const { prisma, resetDatabase, disconnectDatabase } = require('./helpers/db');
const { MISSING_ID, seedUsersByRole } = require('./helpers/fixtures');
const { bearer } = require('./helpers/auth');
const { expectContract } = require('./helpers/contract');

let app;
let staff;
let seed;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
  staff = bearer((await seedUsersByRole()).STAFF);
  const apartments = await prisma.apartment.findMany();
  const households = await prisma.household.findMany({ include: { residents: true } });
  const apt = Object.fromEntries(apartments.map((a) => [a.code, a]));
  const hh = Object.fromEntries(households.map((h) => [h.householdCode, h]));
  const resident = (name) =>
    households.flatMap((h) => h.residents).find((r) => r.fullName === name);
  seed = { apt, hh, an: resident('Nguyễn Văn An'), dung: resident('Lê Thị Dung') };
});

afterAll(async () => {
  await disconnectDatabase();
});

const call = (method, url) => request(app)[method](url).set(staff);
const historyOf = (residentId) =>
  prisma.residentHistory.findMany({ where: { residentId }, orderBy: { createdAt: 'asc' } });

describe('Căn hộ', () => {
  test('IT-APT-01 lọc căn hộ trống', async () => {
    const res = await call('get', '/api/apartments?status=VACANT');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/apartments');
    expect(res.body.data.map((a) => a.code)).toEqual(['602']);
  });

  test('IT-APT-02 thêm căn hộ mới luôn ở trạng thái VACANT', async () => {
    const res = await call('post', '/api/apartments').send({
      code: '1501',
      floor: 15,
      areaSqm: 72.5,
      type: 'RESIDENTIAL',
    });

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/apartments');
    expect(res.body.data.apartment).toMatchObject({ code: '1501', status: 'VACANT' });
  });

  test('IT-APT-03 trùng mã căn hộ trả 409', async () => {
    const res = await call('post', '/api/apartments').send({
      code: '601',
      floor: 6,
      areaSqm: 75.5,
      type: 'RESIDENTIAL',
    });

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/apartments');
  });

  test('IT-APT-04 tầng ngoài 1–30 trả 400', async () => {
    const res = await call('post', '/api/apartments').send({
      code: '3101',
      floor: 31,
      areaSqm: 50,
      type: 'RESIDENTIAL',
    });

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/apartments');
  });
});

describe('Hộ khẩu', () => {
  const newHousehold = () => ({
    householdCode: 'HK-602',
    apartmentId: seed.apt['602'].id,
    moveInDate: '2026-12-01',
    headResident: { fullName: 'Hoàng Văn Em', dateOfBirth: '1990-05-20', gender: 'MALE' },
  });

  test('IT-HH-01 tạo hộ kèm chủ hộ, căn hộ chuyển OCCUPIED, ghi biến động MOVE_IN', async () => {
    const res = await call('post', '/api/households').send(newHousehold());

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/households');
    const { household } = res.body.data;
    expect(household.headResident.fullName).toBe('Hoàng Văn Em');
    const apartment = await prisma.apartment.findUnique({ where: { id: seed.apt['602'].id } });
    expect(apartment.status).toBe('OCCUPIED');
    const history = await historyOf(household.headResident.id);
    expect(history.map((h) => h.changeType)).toContain('MOVE_IN');
  });

  test('IT-HH-02 trùng mã hộ trả 409', async () => {
    const res = await call('post', '/api/households').send({
      ...newHousehold(),
      householdCode: 'HK-601',
    });

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/households');
  });

  test('IT-HH-03 danh sách hộ có số nhân khẩu', async () => {
    const res = await call('get', '/api/households?search=HK-601');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/households');
    expect(res.body.data[0]._count.residents).toBe(2);
  });

  // BUG-IT-03, issue #83: chi tiết hộ vẫn trả nhân khẩu đã chuyển đi (isActive = false).
  test.failing('IT-HH-04 chi tiết hộ chỉ gồm nhân khẩu đang thuộc hộ', async () => {
    await call('delete', `/api/residents/${seed.dung.id}?changeType=MOVE_OUT`);

    const res = await call('get', `/api/households/${seed.hh['HK-601'].id}`);

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/households/{id}');
    expect(res.body.data.household.residents.map((r) => r.fullName)).toEqual(['Nguyễn Văn An']);
    expect(res.body.data.household.headResident.id).toBe(seed.an.id);
  });

  test('IT-HH-05 hộ không tồn tại trả 404', async () => {
    const res = await call('get', `/api/households/${MISSING_ID}`);

    expect(res.status).toBe(404);
    expectContract(res, 'get', '/households/{id}');
  });

  const moveOut601 = () =>
    call('patch', `/api/households/${seed.hh['HK-601'].id}`).send({
      status: 'MOVED_OUT',
      moveOutDate: '2026-12-15',
    });

  test('IT-HH-06 cả hộ chuyển đi: hộ MOVED_OUT, căn hộ về VACANT', async () => {
    const res = await moveOut601();

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/households/{id}');
    expect(res.body.data.household).toMatchObject({ status: 'MOVED_OUT' });
    expect(res.body.data.household.moveOutDate.slice(0, 10)).toBe('2026-12-15');
    const apartment = await prisma.apartment.findUnique({ where: { id: seed.apt['601'].id } });
    expect(apartment.status).toBe('VACANT');
  });

  // BUG-IT-04, issue #84: cả hộ chuyển đi nhưng nhân khẩu vẫn PERMANENT, isActive = true, không có biến động.
  test.failing(
    'IT-HH-10 cả hộ chuyển đi: mọi nhân khẩu chuyển MOVED_OUT và có biến động',
    async () => {
      await moveOut601();

      const residents = await prisma.resident.findMany({
        where: { householdId: seed.hh['HK-601'].id },
      });
      expect(residents.every((r) => r.residencyStatus === 'MOVED_OUT' && !r.isActive)).toBe(true);
      const history = await historyOf(seed.dung.id);
      expect(history.map((h) => h.changeType)).toContain('MOVE_OUT');
    }
  );

  // BUG-IT-02, issue #82: hộ đã chuyển đi vẫn đổi được mã hộ, contract yêu cầu 409.
  test.failing('IT-HH-07 hộ đã chuyển đi không sửa được (409)', async () => {
    await call('patch', `/api/households/${seed.hh['HK-601'].id}`).send({
      status: 'MOVED_OUT',
      moveOutDate: '2026-12-15',
    });

    const res = await call('patch', `/api/households/${seed.hh['HK-601'].id}`).send({
      householdCode: 'HK-601B',
    });

    expect(res.status).toBe(409);
    expectContract(res, 'patch', '/households/{id}');
  });

  test('IT-HH-08 ngày chuyển đi trước ngày chuyển đến trả 400', async () => {
    const res = await call('patch', `/api/households/${seed.hh['HK-601'].id}`).send({
      status: 'MOVED_OUT',
      moveOutDate: '2025-12-31',
    });

    expect(res.status).toBe(400);
    expectContract(res, 'patch', '/households/{id}');
  });

  test('IT-HH-09 chuyển hộ sang căn trống: căn mới OCCUPIED, căn cũ VACANT', async () => {
    const res = await call('patch', `/api/households/${seed.hh['HK-601'].id}`).send({
      apartmentId: seed.apt['602'].id,
    });

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/households/{id}');
    const [oldApt, newApt] = await Promise.all(
      ['601', '602'].map((code) => prisma.apartment.findUnique({ where: { code } }))
    );
    expect(oldApt.status).toBe('VACANT');
    expect(newApt.status).toBe('OCCUPIED');
  });
});

describe('Tách hộ và đổi chủ hộ', () => {
  const splitBody = (overrides = {}) => ({
    householdCode: 'HK-602',
    apartmentId: seed.apt['602'].id,
    residentIds: [seed.dung.id],
    newHeadResidentId: seed.dung.id,
    splitDate: '2026-12-10',
    ...overrides,
  });

  test('IT-SPL-01 tách thành viên sang hộ mới, ghi biến động SPLIT', async () => {
    const res = await call('post', `/api/households/${seed.hh['HK-601'].id}/split`).send(
      splitBody()
    );

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/households/{id}/split');
    const { sourceHousehold, newHousehold } = res.body.data;
    expect(sourceHousehold.residents.map((r) => r.fullName)).toEqual(['Nguyễn Văn An']);
    expect(newHousehold.headResident.id).toBe(seed.dung.id);
    const history = await historyOf(seed.dung.id);
    expect(history.map((h) => h.changeType)).toContain('SPLIT');
  });

  test('IT-SPL-02 không tách được chủ hộ hiện tại (409)', async () => {
    const res = await call('post', `/api/households/${seed.hh['HK-601'].id}/split`).send(
      splitBody({ residentIds: [seed.an.id], newHeadResidentId: seed.an.id })
    );

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/households/{id}/split');
  });

  test('IT-SPL-03 chủ hộ mới phải nằm trong danh sách tách (400)', async () => {
    const res = await call('post', `/api/households/${seed.hh['HK-601'].id}/split`).send(
      splitBody({ newHeadResidentId: seed.an.id })
    );

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/households/{id}/split');
  });

  test('IT-HEAD-01 đổi chủ hộ, ghi biến động CHANGE_HEAD', async () => {
    const res = await call('patch', `/api/households/${seed.hh['HK-601'].id}/change-head`).send({
      newHeadResidentId: seed.dung.id,
      relationships: [{ residentId: seed.an.id, relationshipToHead: 'Chồng' }],
    });

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/households/{id}/change-head');
    expect(res.body.data.household.headResident.id).toBe(seed.dung.id);
    const an = await prisma.resident.findUnique({ where: { id: seed.an.id } });
    expect(an.relationshipToHead).toBe('Chồng');
    const history = await historyOf(seed.dung.id);
    expect(history.map((h) => h.changeType)).toContain('CHANGE_HEAD');
  });

  test('IT-HEAD-02 chủ hộ mới trùng chủ hộ hiện tại trả lỗi', async () => {
    const res = await call('patch', `/api/households/${seed.hh['HK-601'].id}/change-head`).send({
      newHeadResidentId: seed.an.id,
    });

    expect([400, 409]).toContain(res.status);
    expectContract(res, 'patch', '/households/{id}/change-head');
  });
});

describe('Nhân khẩu', () => {
  const newResident = (overrides = {}) => ({
    householdId: seed.hh['HK-601'].id,
    fullName: 'Nguyễn Văn Bé',
    dateOfBirth: '2026-11-30',
    gender: 'MALE',
    relationshipToHead: 'Con',
    changeType: 'BIRTH',
    changeDate: '2026-11-30',
    ...overrides,
  });

  test('IT-RSD-01 thêm nhân khẩu PERMANENT, ghi biến động theo changeType', async () => {
    const res = await call('post', '/api/residents').send(newResident());

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/residents');
    expect(res.body.data.resident).toMatchObject({ residencyStatus: 'PERMANENT', isActive: true });
    const history = await historyOf(res.body.data.resident.id);
    expect(history.map((h) => h.changeType)).toEqual(['BIRTH']);
  });

  test('IT-RSD-02 không dùng quan hệ "Chủ hộ" khi thêm nhân khẩu (400)', async () => {
    const res = await call('post', '/api/residents').send(
      newResident({ relationshipToHead: 'Chủ hộ' })
    );

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/residents');
  });

  test('IT-RSD-03 trùng CCCD trả 409', async () => {
    const dung = await prisma.resident.update({
      where: { id: seed.dung.id },
      data: { cccd: '001190000099' },
    });

    const res = await call('post', '/api/residents').send(
      newResident({ cccd: dung.cccd, dateOfBirth: '1995-01-01', changeType: 'MOVE_IN' })
    );

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/residents');
  });

  test('IT-RSD-04 đổi quan hệ ghi biến động UPDATE_RELATIONSHIP', async () => {
    const res = await call('patch', `/api/residents/${seed.dung.id}`).send({
      relationshipToHead: 'Vợ cả',
    });

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/residents/{id}');
    const history = await historyOf(seed.dung.id);
    expect(history.map((h) => h.changeType)).toContain('UPDATE_RELATIONSHIP');
  });

  test('IT-RSD-05 không sửa được quan hệ của chủ hộ (409)', async () => {
    const res = await call('patch', `/api/residents/${seed.an.id}`).send({
      relationshipToHead: 'Con',
    });

    expect(res.status).toBe(409);
    expectContract(res, 'patch', '/residents/{id}');
  });

  test('IT-RSD-06 chuyển đi: isActive=false, MOVED_OUT, tạm vắng đang hiệu lực chuyển EXPIRED', async () => {
    const declared = await call('post', '/api/temporary-residences').send({
      residentId: seed.dung.id,
      type: 'TEMPORARY_ABSENCE',
      startDate: '2026-12-01',
      address: 'Hải Phòng',
      reason: 'Công tác',
    });
    expect(declared.status).toBe(201);

    const res = await call('delete', `/api/residents/${seed.dung.id}?changeType=MOVE_OUT`);

    expect(res.status).toBe(200);
    expectContract(res, 'delete', '/residents/{id}');
    expect(res.body.data.resident).toMatchObject({ isActive: false, residencyStatus: 'MOVED_OUT' });
    const record = await prisma.temporaryResidence.findUnique({
      where: { id: declared.body.data.temporaryResidence.id },
    });
    expect(record.status).toBe('EXPIRED');
  });

  test('IT-RSD-07 không cho chủ hộ chuyển đi (409)', async () => {
    const res = await call('delete', `/api/residents/${seed.an.id}?changeType=MOVE_OUT`);

    expect(res.status).toBe(409);
    expectContract(res, 'delete', '/residents/{id}');
  });

  test('IT-RSD-08 lịch sử biến động lọc theo nhân khẩu', async () => {
    await call('patch', `/api/residents/${seed.dung.id}`).send({ relationshipToHead: 'Vợ cả' });

    const res = await call('get', `/api/residents/history?residentId=${seed.dung.id}`);

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/residents/history');
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.every((h) => h.resident.id === seed.dung.id)).toBe(true);
  });

  test('IT-RSD-09 tìm theo họ tên không phân biệt hoa thường', async () => {
    const res = await call('get', `/api/residents?search=${encodeURIComponent('NGUYỄN VĂN AN')}`);

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/residents');
    expect(res.body.data.map((r) => r.id)).toEqual([seed.an.id]);
    expect(res.body.meta.total).toBe(1);
  });

  test('IT-RSD-10 tìm theo một phần CCCD', async () => {
    const res = await call('get', `/api/residents?search=${seed.an.cccd.slice(-6)}`);

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/residents');
    expect(res.body.data.map((r) => r.id)).toContain(seed.an.id);
    expect(res.body.data.every((r) => r.cccd.includes(seed.an.cccd.slice(-6)))).toBe(true);
  });

  test('IT-RSD-11 lọc theo hộ khẩu, sắp xếp theo họ tên', async () => {
    const res = await call('get', `/api/residents?householdId=${seed.hh['HK-601'].id}`);

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/residents');
    expect(res.body.data.map((r) => r.fullName)).toEqual(['Lê Thị Dung', 'Nguyễn Văn An']);
  });

  test('IT-RSD-12 mặc định ẩn nhân khẩu đã chuyển đi, isActive=false thì xem được', async () => {
    const moved = await call('delete', `/api/residents/${seed.dung.id}?changeType=MOVE_OUT`);
    expect(moved.status).toBe(200);

    const active = await call('get', `/api/residents?householdId=${seed.hh['HK-601'].id}`);
    const inactive = await call('get', '/api/residents?isActive=false');

    expectContract(active, 'get', '/residents');
    expectContract(inactive, 'get', '/residents');
    expect(active.body.data.map((r) => r.id)).toEqual([seed.an.id]);
    expect(inactive.body.data.map((r) => r.id)).toEqual([seed.dung.id]);
  });

  test('IT-RSD-13 householdId sai định dạng trả 400', async () => {
    const res = await call('get', '/api/residents?householdId=abc');

    expect(res.status).toBe(400);
    expectContract(res, 'get', '/residents');
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('Tạm trú, tạm vắng', () => {
  const declare = (overrides = {}) =>
    call('post', '/api/temporary-residences').send({
      residentId: seed.dung.id,
      type: 'TEMPORARY_ABSENCE',
      startDate: '2026-12-01',
      endDate: '2027-01-31',
      address: 'Hải Phòng',
      reason: 'Công tác',
      ...overrides,
    });

  test('IT-TMP-01 khai báo tạm vắng đổi trạng thái cư trú của nhân khẩu', async () => {
    const res = await declare();

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/temporary-residences');
    const dung = await prisma.resident.findUnique({ where: { id: seed.dung.id } });
    expect(dung.residencyStatus).toBe('TEMPORARY_ABSENT');
  });

  test('IT-TMP-02 mỗi người chỉ có một khai báo ACTIVE (409)', async () => {
    await declare();

    const res = await declare({ startDate: '2027-02-01', endDate: null });

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/temporary-residences');
  });

  test('IT-TMP-03 ngày kết thúc trước ngày bắt đầu trả 400', async () => {
    const res = await declare({ endDate: '2026-11-01' });

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/temporary-residences');
  });

  test('IT-TMP-04 kết thúc tạm vắng đưa nhân khẩu về PERMANENT', async () => {
    const created = await declare();

    const res = await call(
      'patch',
      `/api/temporary-residences/${created.body.data.temporaryResidence.id}`
    ).send({ status: 'EXPIRED' });

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/temporary-residences/{id}');
    const dung = await prisma.resident.findUnique({ where: { id: seed.dung.id } });
    expect(dung.residencyStatus).toBe('PERMANENT');
  });

  test('IT-TMP-05 khai báo đã kết thúc không sửa được (409)', async () => {
    const created = await declare();
    const url = `/api/temporary-residences/${created.body.data.temporaryResidence.id}`;
    await call('patch', url).send({ status: 'CANCELLED' });

    const res = await call('patch', url).send({ endDate: '2027-03-31' });

    expect(res.status).toBe(409);
    expectContract(res, 'patch', '/temporary-residences/{id}');
  });

  test('IT-TMP-06 ngày trả về giữ đúng ngày đã gửi, không lệch múi giờ', async () => {
    const res = await declare();

    expect(res.body.data.temporaryResidence.startDate.slice(0, 10)).toBe('2026-12-01');
    expect(res.body.data.temporaryResidence.endDate.slice(0, 10)).toBe('2027-01-31');
  });
});

describe('Xuất dữ liệu cư trú', () => {
  test('IT-EXP-01 xem trước JSON gồm hộ ACTIVE và khai báo đang hiệu lực', async () => {
    await call('post', '/api/temporary-residences').send({
      residentId: seed.dung.id,
      type: 'TEMPORARY_ABSENCE',
      startDate: '2026-12-01',
      address: 'Hải Phòng',
      reason: 'Công tác',
    });

    const res = await call('get', '/api/residents/authority-export?format=json');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/residents/authority-export');
    expect(res.body.data.households.map((h) => h.householdCode).sort()).toEqual([
      'HK-601',
      'HK-K101',
      'HK-P3001',
    ]);
    const hk601 = res.body.data.households.find((h) => h.householdCode === 'HK-601');
    expect(hk601.memberCount).toBe(2);
    expect(hk601.residents.find((r) => r.id === seed.an.id).isHead).toBe(true);
    expect(res.body.data.temporaryResidences).toHaveLength(1);
  });

  test.each([
    ['csv', /text\/csv/],
    ['xlsx', /spreadsheetml/],
  ])('IT-EXP-02 tải file %s', async (format, contentType) => {
    const res = await call('get', `/api/residents/authority-export?format=${format}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(contentType);
    expect(res.headers['content-disposition']).toMatch(new RegExp(`attachment;.*\\.${format}`));
  });
});
