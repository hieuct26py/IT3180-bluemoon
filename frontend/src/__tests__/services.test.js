import { describe, expect, it, vi, beforeEach } from 'vitest';
import { apiClient } from '../services/apiClient';
import { residentService } from '../services/residentService';
import { statsService } from '../services/statsService';
import { v2Service } from '../services/v2Service';
import { cleanParams, unwrapResponse } from '../services/serviceHelpers';

describe('API service helpers and modules', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('cleanParams strips empty, null, and undefined values', () => {
    expect(cleanParams({ page: 1, search: '', floor: null, status: undefined })).toEqual({
      page: 1,
    });
  });

  it('unwrapResponse extracts data and meta from standard envelope', () => {
    const result = unwrapResponse({
      data: { success: true, data: [{ id: '1' }], meta: { total: 1 }, error: null },
    });
    expect(result).toEqual({ data: [{ id: '1' }], meta: { total: 1 } });
  });

  it('residentService calls /apartments with cleaned params', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { success: true, data: [], meta: { total: 0 } },
    });

    await residentService.getApartments({ page: 1, floor: '' });
    expect(getSpy).toHaveBeenCalledWith('/apartments', { params: { page: 1 } });
  });

  it('statsService calls /stats/dashboard', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { success: true, data: { occupiedApartments: 10 }, meta: null },
    });

    const res = await statsService.getDashboardStats();
    expect(getSpy).toHaveBeenCalledWith('/stats/dashboard');
    expect(res.data).toEqual({ occupiedApartments: 10 });
  });

  it('v2Service calls /billing-periods/:id/calculate-parking', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { success: true, data: { processed: 5 }, meta: null },
    });

    const res = await v2Service.calculateParkingFees('period-1');
    expect(postSpy).toHaveBeenCalledWith('/billing-periods/period-1/calculate-parking');
    expect(res.data).toEqual({ processed: 5 });
  });
});
