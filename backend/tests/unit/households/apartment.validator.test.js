const {
  listApartmentsQuerySchema,
  createApartmentBodySchema,
} = require('../../../src/validators/apartment.validator');

describe('apartment.validator', () => {
  describe('listApartmentsQuerySchema', () => {
    test('applies default page=1 and limit=20 when query is empty', () => {
      const parsed = listApartmentsQuerySchema.parse({});
      expect(parsed).toEqual({
        page: 1,
        limit: 20,
        search: undefined,
        floor: undefined,
        type: undefined,
        status: undefined,
      });
    });

    test('coerces numeric query params and strips empty filter strings', () => {
      const parsed = listApartmentsQuerySchema.parse({
        page: '2',
        limit: '15',
        floor: '6',
        type: 'RESIDENTIAL',
        status: '',
        search: '  601  ',
      });

      expect(parsed).toEqual({
        page: 2,
        limit: 15,
        floor: 6,
        type: 'RESIDENTIAL',
        status: undefined,
        search: '601',
      });
    });

    test('rejects invalid floor range, limit > 100 and unknown enum values', () => {
      expect(() => listApartmentsQuerySchema.parse({ floor: '0' })).toThrow();
      expect(() => listApartmentsQuerySchema.parse({ floor: '31' })).toThrow();
      expect(() => listApartmentsQuerySchema.parse({ limit: '101' })).toThrow();
      expect(() => listApartmentsQuerySchema.parse({ type: 'VILLA' })).toThrow();
      expect(() => listApartmentsQuerySchema.parse({ status: 'DELETED' })).toThrow();
    });
  });

  describe('createApartmentBodySchema', () => {
    test('normalizes apartment code to uppercase and applies default type & status', () => {
      const parsed = createApartmentBodySchema.parse({
        code: '  k101 ',
        floor: '1',
        areaSqm: '120.5',
      });

      expect(parsed).toEqual({
        code: 'K101',
        floor: 1,
        areaSqm: 120.5,
        type: 'RESIDENTIAL',
        status: 'VACANT',
      });
    });

    test('rejects blank code, floor out of 1..30 and non-positive areaSqm', () => {
      expect(() =>
        createApartmentBodySchema.parse({ code: '   ', floor: 5, areaSqm: 75 })
      ).toThrow();
      expect(() =>
        createApartmentBodySchema.parse({ code: 'P3101', floor: 31, areaSqm: 150 })
      ).toThrow();
      expect(() =>
        createApartmentBodySchema.parse({ code: '601', floor: 6, areaSqm: 0 })
      ).toThrow();
      expect(() =>
        createApartmentBodySchema.parse({ code: '601', floor: 6, areaSqm: -10 })
      ).toThrow();
    });
  });
});
