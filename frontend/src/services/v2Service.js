import { apiClient } from './apiClient';
import { cleanParams, downloadFile, unwrapResponse } from './serviceHelpers';

export const v2Service = {
  // Vehicles (FR-21)
  async getVehicles(params) {
    const res = await apiClient.get('/vehicles', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  async createVehicle(payload) {
    const res = await apiClient.post('/vehicles', payload);
    return unwrapResponse(res);
  },

  async updateVehicle(id, payload) {
    const res = await apiClient.patch(`/vehicles/${id}`, payload);
    return unwrapResponse(res);
  },

  async unregisterVehicle(id) {
    const res = await apiClient.delete(`/vehicles/${id}`);
    return unwrapResponse(res);
  },

  // Billing Periods & Parking Calculation (FR-22)
  async getFeeTypes(params) {
    const res = await apiClient.get('/fee-types', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  async getBillingPeriods(params) {
    const res = await apiClient.get('/billing-periods', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  async calculateParkingFees(billingPeriodId) {
    const res = await apiClient.post(`/billing-periods/${billingPeriodId}/calculate-parking`);
    return unwrapResponse(res);
  },

  // Utility Import & Reconciliation (FR-23, FR-24)
  async downloadUtilityTemplate(format = 'xlsx') {
    const ext = format === 'csv' ? 'csv' : 'xlsx';
    await downloadFile('/utilities/template', { format }, `bluemoon-utility-template.${ext}`);
  },

  async previewUtilityImport(formData) {
    const res = await apiClient.post('/utilities/import/preview', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return unwrapResponse(res);
  },

  async commitUtilityImport(payload) {
    const res = await apiClient.post('/utilities/import/commit', payload);
    return unwrapResponse(res);
  },

  async getV2SummaryStats(params) {
    const res = await apiClient.get('/stats/v2-summary', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  async exportUtilitiesReport(params) {
    const ext = params?.format === 'csv' ? 'csv' : 'xlsx';
    await downloadFile('/reports/export/utilities', params, `bluemoon-utility-reconciliation.${ext}`);
  },
};

export const PARKING_MOTORBIKE_CODE = 'PARKING_MOTORBIKE';
export const PARKING_CAR_CODE = 'PARKING_CAR';

function parseParkingRate(feeType) {
  if (!feeType || feeType.unitPrice === null || feeType.unitPrice === undefined) return null;
  const num = Number(feeType.unitPrice);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
}

/**
 * Tải toàn bộ đơn giá PARKING đang hoạt động từ /fee-types theo mã dịch vụ.
 * Dùng chung cho cả màn Tổng hợp phí gửi xe và màn Quản lý phương tiện.
 */
export async function fetchActiveParkingRates({ isCancelled } = {}) {
  const firstPage = await v2Service.getFeeTypes({
    category: 'PARKING',
    isActive: true,
    page: 1,
    limit: 100,
  });
  if (isCancelled?.()) return { MOTORBIKE: null, CAR: null };

  const collected = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
  const totalPages = Math.max(1, Number(firstPage?.meta?.totalPages) || 1);

  for (let currentPage = 2; currentPage <= totalPages; currentPage += 1) {
    if (isCancelled?.()) return { MOTORBIKE: null, CAR: null };
    const nextPage = await v2Service.getFeeTypes({
      category: 'PARKING',
      isActive: true,
      page: currentPage,
      limit: 100,
    });
    if (isCancelled?.()) return { MOTORBIKE: null, CAR: null };
    if (Array.isArray(nextPage?.data)) {
      collected.push(...nextPage.data);
    }
  }

  const activeFeeTypes = collected.filter(
    (ft) => ft?.isActive !== false && (ft?.category === 'PARKING' || !ft?.category)
  );
  const motorbikeFee = activeFeeTypes.find((ft) => ft?.code === PARKING_MOTORBIKE_CODE);
  const carFee = activeFeeTypes.find((ft) => ft?.code === PARKING_CAR_CODE);

  return {
    MOTORBIKE: parseParkingRate(motorbikeFee),
    CAR: parseParkingRate(carFee),
  };
}
