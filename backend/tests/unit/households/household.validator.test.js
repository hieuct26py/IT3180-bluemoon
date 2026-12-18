const {
  householdIdParamsSchema,
  listHouseholdsQuerySchema,
  createHouseholdBodySchema,
  updateHouseholdBodySchema,
} = require('../../../src/validators/household.validator');

describe('household.validator', () => {
  const validAptId = '11111111-1111-4111-8111-111111111111';

  describe('householdIdParamsSchema', () => {
    test('accepts valid UUID and rejects malformed id', () => {
      expect(householdIdParamsSchema.parse({ id: validAptId })).toEqual({ id: validAptId });
      expect(() => householdIdParamsSchema.parse({ id: 'invalid-uuid' })).toThrow();
    });
  });

  describe('listHouseholdsQuerySchema', () => {
    test('applies default pagination and strips empty filter params', () => {
      const parsed = listHouseholdsQuerySchema.parse({
        page: '2',
        limit: '15',
        floor: '',
        status: '',
        apartmentId: '',
        search: '  HK-601  ',
      });

      expect(parsed).toEqual({
        page: 2,
        limit: 15,
        floor: undefined,
        status: undefined,
        apartmentId: undefined,
        search: 'HK-601',
      });
    });

    test('rejects invalid floor, status, apartmentId and limit > 100', () => {
      expect(() => listHouseholdsQuerySchema.parse({ floor: '35' })).toThrow();
      expect(() => listHouseholdsQuerySchema.parse({ status: 'ARCHIVED' })).toThrow();
      expect(() => listHouseholdsQuerySchema.parse({ apartmentId: 'not-uuid' })).toThrow();
      expect(() => listHouseholdsQuerySchema.parse({ limit: '150' })).toThrow();
    });
  });

  describe('createHouseholdBodySchema', () => {
    test('normalizes householdCode to uppercase and supports optional headResident', () => {
      const parsed = createHouseholdBodySchema.parse({
        householdCode: '  hk-601 ',
        apartmentId: validAptId,
        moveInDate: '2026-01-15',
        headResident: {
          fullName: '  Nguyễn Văn An ',
          cccd: '001090000001',
          dateOfBirth: '1990-05-15',
          gender: 'MALE',
          phone: '0911111111',
        },
      });

      expect(parsed.householdCode).toBe('HK-601');
      expect(parsed.status).toBe('ACTIVE');
      expect(parsed.moveInDate).toBeInstanceOf(Date);
      expect(parsed.headResident).toMatchObject({
        fullName: 'Nguyễn Văn An',
        cccd: '001090000001',
        gender: 'MALE',
        relationshipToHead: 'Chủ hộ',
        residencyStatus: 'PERMANENT',
      });
    });

    test('rejects moveOutDate earlier than moveInDate and invalid headResident CCCD/gender', () => {
      expect(() =>
        createHouseholdBodySchema.parse({
          householdCode: 'HK-602',
          apartmentId: validAptId,
          moveInDate: '2026-05-10',
          moveOutDate: '2026-05-01',
        })
      ).toThrow();

      expect(() =>
        createHouseholdBodySchema.parse({
          householdCode: 'HK-602',
          apartmentId: validAptId,
          moveInDate: '2026-05-10',
          headResident: {
            fullName: 'Trần Văn B',
            cccd: '123',
            dateOfBirth: '1992-01-01',
            gender: 'UNKNOWN',
          },
        })
      ).toThrow();
    });
  });

  describe('updateHouseholdBodySchema', () => {
    test('rejects empty payload and transforms empty moveOutDate string to null', () => {
      expect(() => updateHouseholdBodySchema.parse({})).toThrow();

      const parsed = updateHouseholdBodySchema.parse({
        householdCode: ' hk-601-new ',
        status: 'ACTIVE',
        moveOutDate: '',
      });

      expect(parsed).toEqual({
        householdCode: 'HK-601-NEW',
        status: 'ACTIVE',
        moveOutDate: null,
      });
    });
  });
});
