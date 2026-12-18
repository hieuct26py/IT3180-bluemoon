import { apiClient } from './apiClient';
import { cleanParams, downloadFile, unwrapResponse } from './serviceHelpers';

export const statsService = {
  // Dashboard & Period / Voluntary Stats (FR-17, FR-18)
  async getDashboardStats() {
    const res = await apiClient.get('/stats/dashboard');
    return unwrapResponse(res);
  },

  async getStatsByPeriod(params) {
    const res = await apiClient.get('/stats/by-period', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  async getVoluntaryStats(params) {
    const res = await apiClient.get('/stats/voluntary', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  // Debtors Lookup (FR-19)
  async getDebtors(params) {
    const res = await apiClient.get('/stats/debtors', { params: cleanParams(params) });
    return unwrapResponse(res);
  },

  // Excel / CSV Exports (FR-20)
  async exportMonthlyReport(params) {
    const ext = params?.format === 'csv' ? 'csv' : 'xlsx';
    await downloadFile('/reports/export/monthly', params, `bluemoon-monthly-report.${ext}`);
  },

  async exportVoluntaryReport(params) {
    const ext = params?.format === 'csv' ? 'csv' : 'xlsx';
    await downloadFile('/reports/export/voluntary', params, `bluemoon-voluntary-fund.${ext}`);
  },
};
