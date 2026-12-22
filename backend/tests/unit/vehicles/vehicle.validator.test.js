const {
  normalizeLicensePlate,
  vehicleIdParamsSchema,
  listVehiclesQuerySchema,
  createVehicleBodySchema,
  updateVehicleBodySchema,
  unregisterVehicleQuerySchema,
} = require('../../../src/validators/vehicle.validator');

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

describe('vehicle.validator', () => {
  describe('normalizeLicensePlate', () => {
    it('trims, uppercases and removes whitespace inside plate', () => {
      expect(normalizeLicensePlate(' 29a - 123.45 ')).toBe('29A-123.45');
    });

    it('returns non-string values unchanged', () => {
      expect(normalizeLicensePlate(null)).toBeNull();
      expect(normalizeLicensePlate(undefined)).toBeUndefined();
    });
  });

  describe('vehicleIdParamsSchema', () => {
    it('accepts valid UUID and rejects invalid UUID', () => {
      expect(vehicleIdParamsSchema.safeParse({ id: VALID_UUID }).success).toBe(true);
      expect(vehicleIdParamsSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(false);
    });
  });

  describe('listVehiclesQuerySchema', () => {
    it('keeps isActive undefined when omitted or empty string', () => {
      const omitted = listVehiclesQuerySchema.parse({});
      expect(omitted.isActive).toBeUndefined();
      expect(omitted.page).toBe(1);
      expect(omitted.limit).toBe(20);

      const empty = listVehiclesQuerySchema.parse({ isActive: '' });
      expect(empty.isActive).toBeUndefined();
    });

    it('parses isActive false and true strings safely', () => {
      expect(listVehiclesQuerySchema.parse({ isActive: 'false' }).isActive).toBe(false);
      expect(listVehiclesQuerySchema.parse({ isActive: 'true' }).isActive).toBe(true);
      expect(listVehiclesQuerySchema.safeParse({ isActive: 'yes' }).success).toBe(false);
    });

    it('accepts valid filters including vehicleType, licensePlate, householdId, page and limit', () => {
      const parsed = listVehiclesQuerySchema.parse({
        page: '2',
        limit: '10',
        householdId: VALID_UUID,
        vehicleType: 'CAR',
        licensePlate: ' 30H-999.88 ',
        search: '1205',
      });

      expect(parsed).toEqual({
        page: 2,
        limit: 10,
        householdId: VALID_UUID,
        vehicleType: 'CAR',
        isActive: undefined,
        licensePlate: '30H-999.88',
        search: '1205',
      });
    });
  });

  describe('createVehicleBodySchema', () => {
    it('normalizes licensePlate and accepts valid MOTORBIKE payload', () => {
      const parsed = createVehicleBodySchema.parse({
        householdId: VALID_UUID,
        licensePlate: ' 29a - 123.45 ',
        vehicleType: 'MOTORBIKE',
        registeredAt: '2026-12-01',
      });

      expect(parsed.licensePlate).toBe('29A-123.45');
      expect(parsed.vehicleType).toBe('MOTORBIKE');
      expect(parsed.registeredAt).toEqual(new Date('2026-12-01T00:00:00.000Z'));
    });

    it('rejects invalid calendar dates like 2026-02-30 and accepts leap day 2028-02-29', () => {
      expect(
        createVehicleBodySchema.safeParse({
          householdId: VALID_UUID,
          licensePlate: '29A-12345',
          vehicleType: 'CAR',
          registeredAt: '2026-02-30',
        }).success
      ).toBe(false);

      expect(
        createVehicleBodySchema.safeParse({
          householdId: VALID_UUID,
          licensePlate: '29A-12345',
          vehicleType: 'CAR',
          registeredAt: '2026-12-01T08:00:00Z',
        }).success
      ).toBe(false);

      const leap = createVehicleBodySchema.parse({
        householdId: VALID_UUID,
        licensePlate: '29A-12345',
        vehicleType: 'CAR',
        registeredAt: '2028-02-29',
      });
      expect(leap.registeredAt).toEqual(new Date('2028-02-29T00:00:00.000Z'));
    });

    it('rejects invalid vehicleType, too-short plate, invalid characters and invalid UUID', () => {
      expect(
        createVehicleBodySchema.safeParse({
          householdId: VALID_UUID,
          licensePlate: '29A-12345',
          vehicleType: 'TRUCK',
        }).success
      ).toBe(false);

      expect(
        createVehicleBodySchema.safeParse({
          householdId: VALID_UUID,
          licensePlate: '29',
          vehicleType: 'CAR',
        }).success
      ).toBe(false);

      expect(
        createVehicleBodySchema.safeParse({
          householdId: VALID_UUID,
          licensePlate: '29A@12345',
          vehicleType: 'CAR',
        }).success
      ).toBe(false);

      expect(
        createVehicleBodySchema.safeParse({
          householdId: 'invalid-uuid',
          licensePlate: '29A-12345',
          vehicleType: 'CAR',
        }).success
      ).toBe(false);
    });
  });

  describe('updateVehicleBodySchema', () => {
    it('rejects empty update body', () => {
      expect(updateVehicleBodySchema.safeParse({}).success).toBe(false);
    });

    it('accepts partial update and normalizes licensePlate', () => {
      const parsed = updateVehicleBodySchema.parse({
        licensePlate: ' 30e - 678.90 ',
      });

      expect(parsed).toEqual({
        licensePlate: '30E-678.90',
      });
    });

    it('rejects 2026-02-30 and accepts 2028-02-29 on updateVehicleBodySchema', () => {
      expect(updateVehicleBodySchema.safeParse({ registeredAt: '2026-02-30' }).success).toBe(false);
      const leap = updateVehicleBodySchema.parse({ registeredAt: '2028-02-29' });
      expect(leap.registeredAt).toEqual(new Date('2028-02-29T00:00:00.000Z'));
    });
  });

  describe('unregisterVehicleQuerySchema', () => {
    it('accepts empty query or valid ISO date string and rejects invalid calendar date', () => {
      expect(unregisterVehicleQuerySchema.parse({})).toEqual({});
      expect(unregisterVehicleQuerySchema.parse({ unregisteredAt: '' })).toEqual({});

      const parsed = unregisterVehicleQuerySchema.parse({ unregisteredAt: '2026-12-20' });
      expect(parsed.unregisteredAt).toEqual(new Date('2026-12-20T00:00:00.000Z'));

      const leap = unregisterVehicleQuerySchema.parse({ unregisteredAt: '2028-02-29' });
      expect(leap.unregisteredAt).toEqual(new Date('2028-02-29T00:00:00.000Z'));

      expect(unregisterVehicleQuerySchema.safeParse({ unregisteredAt: '2026-02-30' }).success).toBe(
        false
      );
      expect(
        unregisterVehicleQuerySchema.safeParse({ unregisteredAt: '2026-12-20T08:00:00Z' }).success
      ).toBe(false);
      expect(unregisterVehicleQuerySchema.safeParse({ unregisteredAt: 'not-a-date' }).success).toBe(
        false
      );
    });
  });
});
