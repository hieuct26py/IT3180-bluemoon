import { apiClient } from './apiClient';
import { cleanParams, unwrapResponse } from './serviceHelpers';

export type Query = Record<string, string | number | boolean | undefined>;
export type Fee = {
  id: string;
  code: string;
  name: string;
  category: string;
  calculationMethod: string;
  unitPrice: number;
  unit?: string;
  description?: string;
  isActive: boolean;
};
export type Period = {
  id: string;
  code: string;
  name: string;
  year: number;
  month: number;
  dueDate: string;
  status: 'OPEN' | 'CLOSED';
  _count?: { invoices: number };
};
export type Household = {
  id: string;
  householdCode: string;
  apartment?: { code: string };
  headResident?: { fullName: string } | null;
};
export type Invoice = {
  id: string;
  invoiceCode: string;
  householdId: string;
  billingPeriodId: string;
  household: Household;
  billingPeriod: Pick<Period, 'id' | 'code' | 'name'>;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  status: 'UNPAID' | 'PARTIAL' | 'PAID';
  items: Array<{
    id: string;
    feeName: string;
    feeType?: Pick<Fee, 'category'> | null;
    quantity: number | string;
    unitPrice: number;
    amount: number;
  }>;
};
export type Payment = {
  id: string;
  receiptCode: string;
  household: Household;
  payerName: string;
  amount: number;
  method: 'CASH' | 'BANK_TRANSFER';
  paymentDate: string;
  status: 'COMPLETED' | 'VOIDED';
  voidReason?: string | null;
  voidedAt?: string | null;
  invoice?: Pick<Invoice, 'id' | 'invoiceCode' | 'billingPeriod'> | null;
  feeType?: Pick<Fee, 'id' | 'code' | 'name'> | null;
  collectedBy: { fullName: string };
};
export type CampaignStats = {
  feeTypeId: string;
  totalAmount: number;
  participatingHouseholds: number;
  contributionCount: number;
};

const timeout = 15000;
const segment = (value: string) => encodeURIComponent(value);
const invalid = () => new Error('Dữ liệu trả về không đúng định dạng. Vui lòng tải lại.');

async function read(path: string, params: Query = {}, signal?: AbortSignal) {
  const response = await apiClient.get(path, { params: cleanParams(params), signal, timeout });
  return unwrapResponse(response);
}

async function list<T>(path: string, params: Query, signal?: AbortSignal) {
  const { data, meta } = await read(path, params, signal);
  // The current server wraps household history, whereas MSW returns the array directly.
  const rows = path.endsWith('/payment-history') ? (data?.payments ?? data) : data;
  if (!Array.isArray(rows)) throw invalid();
  return {
    rows: rows as T[],
    totalPages: Math.max(1, meta?.totalPages ?? 1),
    total: meta?.total ?? rows.length,
  };
}

async function detail<T>(path: string, field: string, signal?: AbortSignal) {
  const { data } = await read(path, {}, signal);
  if (!data?.[field]?.id) throw invalid();
  return data[field] as T;
}

// A period is addressed by id in the UI but the API only exposes the paged collection.
async function findPeriod(id: string, signal?: AbortSignal): Promise<Period> {
  for (let page = 1; ; page++) {
    const result = await list<Period>('/billing-periods', { page, limit: 100 }, signal);
    const period = result.rows.find((row) => row.id === id);
    if (period) return period;
    if (page >= result.totalPages || !result.rows.length) break;
  }
  throw new Error('Không tìm thấy kỳ thu.');
}

export const financeService = {
  fees: (query: Query, signal?: AbortSignal) => list<Fee>('/fee-types', query, signal),
  campaigns: (query: Query, signal?: AbortSignal) =>
    list<Fee>('/voluntary-campaigns', query, signal),
  periods: (query: Query, signal?: AbortSignal) => list<Period>('/billing-periods', query, signal),
  invoices: (query: Query, signal?: AbortSignal) => list<Invoice>('/invoices', query, signal),
  payments: (query: Query, signal?: AbortSignal) => list<Payment>('/payments', query, signal),
  households: (query: Query, signal?: AbortSignal) => list<Household>('/households', query, signal),
  history: (id: string, query: Query, signal?: AbortSignal) =>
    list<Payment>('/households/' + segment(id) + '/payment-history', query, signal),
  period: findPeriod,
  invoice: (id: string, signal?: AbortSignal) =>
    detail<Invoice>('/invoices/' + segment(id), 'invoice', signal),
  receipt: (id: string, signal?: AbortSignal) =>
    detail<Payment>('/payments/' + segment(id) + '/receipt', 'receipt', signal),
  async campaignStats(signal?: AbortSignal): Promise<CampaignStats[]> {
    const { data } = await read('/stats/voluntary', {}, signal);
    if (!Array.isArray(data?.campaigns)) throw invalid();
    return data.campaigns;
  },
  createFee: (body: Partial<Fee>) => apiClient.post('/fee-types', body, { timeout }),
  updateFee: (id: string, body: Partial<Fee>) =>
    apiClient.patch('/fee-types/' + segment(id), body, { timeout }),
  createCampaign: (body: Pick<Fee, 'code' | 'name' | 'description'>) =>
    apiClient.post('/voluntary-campaigns', body, { timeout }),
  createPeriod: (body: Pick<Period, 'month' | 'year' | 'dueDate'>) =>
    apiClient.post('/billing-periods', body, { timeout }),
  async generate(id: string, skipExisting: boolean) {
    const response = await apiClient.post(
      '/billing-periods/' + segment(id) + '/generate',
      { skipExisting },
      { timeout: 60000 }
    );
    return unwrapResponse(response).data.generatedCount as number;
  },
  closePeriod: (id: string) =>
    apiClient.patch('/billing-periods/' + segment(id) + '/close', {}, { timeout }),
  // New collections go through usePaymentSubmission to retain the original key on retries.
  voidPayment: (id: string, reason: string) =>
    apiClient.post(
      '/payments/' + segment(id) + '/void',
      { voidReason: reason.trim() },
      { timeout }
    ),
};
