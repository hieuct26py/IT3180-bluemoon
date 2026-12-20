import { apiClient } from './apiClient';
import { cleanParams, downloadFile, unwrapResponse } from './serviceHelpers';

export const residentService = {
  // Apartments (FR-05)
  async getApartments(params) {
    const res = await apiClient.get('/apartments', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  async createApartment(payload) {
    const res = await apiClient.post('/apartments', payload);
    return unwrapResponse(res);
  },

  // Households (FR-06, FR-07, FR-08)
  async getHouseholds(params) {
    const res = await apiClient.get('/households', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  async getHouseholdById(id) {
    const res = await apiClient.get(`/households/${id}`);
    return unwrapResponse(res);
  },

  async createHousehold(payload) {
    const res = await apiClient.post('/households', payload);
    return unwrapResponse(res);
  },

  async updateHousehold(id, payload) {
    const res = await apiClient.patch(`/households/${id}`, payload);
    return unwrapResponse(res);
  },

  async splitHousehold(id, payload) {
    const res = await apiClient.post(`/households/${id}/split`, payload);
    return unwrapResponse(res);
  },

  async changeHouseholdHead(id, payload) {
    const res = await apiClient.patch(`/households/${id}/change-head`, payload);
    return unwrapResponse(res);
  },

  async getHouseholdPaymentHistory(id, params) {
    const res = await apiClient.get(`/households/${id}/payment-history`, {
      params: cleanParams(params),
    });
    return unwrapResponse(res);
  },

  // Residents & History (FR-09)
  async getResidents(params) {
    const res = await apiClient.get('/residents', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  async createResident(payload) {
    const res = await apiClient.post('/residents', payload);
    return unwrapResponse(res);
  },

  async updateResident(id, payload) {
    const res = await apiClient.patch(`/residents/${id}`, payload);
    return unwrapResponse(res);
  },

  async deleteResident(id, params) {
    const res = await apiClient.delete(`/residents/${id}`, { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  async getResidentHistory(params) {
    const res = await apiClient.get('/residents/history', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  // Temporary Residence / Absence (FR-10)
  async getTemporaryResidences(params) {
    const res = await apiClient.get('/temporary-residences', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  async createTemporaryResidence(payload) {
    const res = await apiClient.post('/temporary-residences', payload);
    return unwrapResponse(res);
  },

  async updateTemporaryResidence(id, payload) {
    const res = await apiClient.patch(`/temporary-residences/${id}`, payload);
    return unwrapResponse(res);
  },

  // Authority Export (FR-11)
  async getAuthorityExportData(params) {
    const res = await apiClient.get('/residents/authority-export', {
      params: cleanParams({ ...params, format: 'json' }),
    });
    return unwrapResponse(res);
  },

  async downloadAuthorityExport(params) {
    const ext = params?.format === 'csv' ? 'csv' : 'xlsx';
    await downloadFile('/residents/authority-export', params, `bluemoon-authority-export.${ext}`);
  },
};

async function collectAllPages(fetchPage, params = {}, { isCancelled } = {}) {
  const firstPage = await fetchPage({ ...params, page: 1, limit: 100 });
  if (isCancelled?.()) return [];

  const collected = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
  const totalPages = Math.max(1, Number(firstPage?.meta?.totalPages) || 1);

  for (let page = 2; page <= totalPages; page += 1) {
    if (isCancelled?.()) return [];
    const nextPage = await fetchPage({ ...params, page, limit: 100 });
    if (isCancelled?.()) return [];
    if (Array.isArray(nextPage?.data)) {
      collected.push(...nextPage.data);
    }
  }

  return collected;
}

/**
 * Tải toàn bộ căn hộ qua tất cả các trang theo `meta.totalPages`.
 * @param {Record<string, unknown>} [params]
 * @param {{ isCancelled?: () => boolean }} [options]
 * @returns {Promise<Array<any>>}
 */
export async function fetchAllApartments(params = {}, options = {}) {
  return collectAllPages((query) => residentService.getApartments(query), params, options);
}

/**
 * Tải toàn bộ hộ khẩu qua tất cả các trang theo `meta.totalPages`.
 * @param {Record<string, unknown>} [params]
 * @param {{ isCancelled?: () => boolean }} [options]
 * @returns {Promise<Array<any>>}
 */
export async function fetchAllHouseholds(params = {}, options = {}) {
  return collectAllPages((query) => residentService.getHouseholds(query), params, options);
}
