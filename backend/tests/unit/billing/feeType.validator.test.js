const {
  feeTypeIdParamsSchema,
  listFeeTypesQuerySchema,
  createFeeTypeBodySchema,
  updateFeeTypeBodySchema,
  listVoluntaryCampaignsQuerySchema,
  createVoluntaryCampaignBodySchema,
} = require('../../../src/validators/feeType.validator');

describe('feeType.validator', () => {
  test('validates UUID params and list query defaults', () => {
    const validId = '11111111-1111-4111-8111-111111111111';
    expect(feeTypeIdParamsSchema.parse({ id: validId })).toEqual({ id: validId });
    expect(() => feeTypeIdParamsSchema.parse({ id: 'invalid-uuid' })).toThrow();

    expect(
      listFeeTypesQuerySchema.parse({
        page: '',
        limit: '',
        isActive: 'true',
        category: 'MANDATORY',
      })
    ).toEqual({
      page: 1,
      limit: 20,
      isActive: true,
      category: 'MANDATORY',
    });

    expect(
      listVoluntaryCampaignsQuerySchema.parse({ isActive: 'false', search: '  quỹ  ' })
    ).toEqual({
      page: 1,
      limit: 20,
      isActive: false,
      search: 'quỹ',
    });
  });

  test('normalizes createFeeTypeBodySchema code uppercase and rejects invalid fields', () => {
    const parsed = createFeeTypeBodySchema.parse({
      code: '  service_fee ',
      name: '  Phí dịch vụ  ',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 5000,
      unit: 'VND/m2',
    });

    expect(parsed).toEqual({
      code: 'SERVICE_FEE',
      name: 'Phí dịch vụ',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 5000,
      unit: 'VND/m2',
      isActive: true,
    });

    expect(() =>
      createFeeTypeBodySchema.parse({
        code: 'bad code!',
        name: 'Test',
        category: 'MANDATORY',
        calculationMethod: 'BY_AREA',
        unitPrice: 5000,
      })
    ).toThrow();

    expect(() =>
      createFeeTypeBodySchema.parse({
        code: 'TEST_FEE',
        name: 'Test',
        category: 'MANDATORY',
        calculationMethod: 'BY_AREA',
        unitPrice: -100,
      })
    ).toThrow();
  });

  test('requires at least one field in updateFeeTypeBodySchema and sets defaults in voluntary campaign', () => {
    expect(() => updateFeeTypeBodySchema.parse({})).toThrow();
    expect(updateFeeTypeBodySchema.parse({ unitPrice: 8000 })).toEqual({ unitPrice: 8000 });

    const campaign = createVoluntaryCampaignBodySchema.parse({
      code: 'quy_bien_dao',
      name: 'Quỹ vì biển đảo Việt Nam',
    });
    expect(campaign).toEqual({
      code: 'QUY_BIEN_DAO',
      name: 'Quỹ vì biển đảo Việt Nam',
      unitPrice: 0,
      unit: 'VND',
      isActive: true,
    });
  });
});
