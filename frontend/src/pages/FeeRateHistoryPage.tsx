import { Link } from 'react-router-dom';
import { DataTable } from '../components/ui/DataTable';
import { Heading, dateVN, money, secondary, useFinanceList } from '../components/finance/FinanceUI';
import { apiClient } from '../services/apiClient';
import { cleanParams } from '../services/serviceHelpers';
import type { Query } from '../services/financeService';

type RateChange = {
  id: string;
  createdAt: string;
  actor: { fullName: string } | null;
  detail?: {
    action?: string;
    code?: string;
    name?: string;
    previousUnitPrice?: number | null;
    newUnitPrice?: number;
    suggestedUnitPrice?: number | null;
  };
};

async function loadChanges(query: Query, signal: AbortSignal) {
  const { data } = await apiClient.get('/audit-logs', {
    params: cleanParams({ ...query, action: 'FEE_PRICE_UPDATED', entityType: 'FeeType' }),
    signal,
    timeout: 15000,
  });
  if (!Array.isArray(data.data)) throw new Error('Chưa đọc được lịch sử đơn giá. Vui lòng thử lại.');
  return {
    rows: data.data as RateChange[],
    totalPages: Math.max(1, data.meta?.totalPages ?? 1),
    total: data.meta?.total ?? data.data.length,
  };
}

// The audit endpoint is restricted to administrators. Never fetch all logs for an accountant.
export function FeeRateHistoryPage() {
  const { table } = useFinanceList(loadChanges);
  return (
    <section className="space-y-5">
      <Heading
        title="Lịch sử đơn giá"
        subtitle="Thay đổi ghi nhận trong nhật ký quản trị, theo giờ Việt Nam."
      >
        <Link className={secondary} to="/fee-types">
          Danh mục khoản thu
        </Link>
      </Heading>
      <DataTable
        {...table}
        caption="Thay đổi đơn giá"
        searchLabel=""
        columns={[
          {
            key: 'createdAt',
            label: 'Thời điểm',
            render: (r: RateChange) => dateVN(r.createdAt, true),
          },
          {
            key: 'code',
            label: 'Khoản thu',
            render: (r: RateChange) => (
              <div>
                <p>{r.detail?.name || r.detail?.code || '—'}</p>
                {r.detail?.name && r.detail?.code && <small>{r.detail.code}</small>}
              </div>
            ),
          },
          {
            key: 'action',
            label: 'Nghiệp vụ',
            render: (r: RateChange) => ({
              FEE_TYPE_CREATED: 'Tạo khoản thu',
              VOLUNTARY_CAMPAIGN_CREATED: 'Tạo quỹ tự nguyện',
              FEE_TYPE_STATUS_UPDATED: 'Đổi trạng thái',
              FEE_TYPE_DEACTIVATED: 'Ngừng áp dụng',
              FEE_PRICE_UPDATED: 'Đổi đơn giá',
            } as Record<string, string>)[r.detail?.action ?? ''] ?? '—',
          },
          {
            key: 'previous',
            label: 'Giá trước',
            align: 'right',
            render: (r: RateChange) => money(r.detail?.previousUnitPrice),
          },
          {
            key: 'next',
            label: 'Giá mới',
            align: 'right',
            render: ({ detail }: RateChange) => {
              if (detail?.action !== 'VOLUNTARY_CAMPAIGN_CREATED') return money(detail?.newUnitPrice);
              if (detail.suggestedUnitPrice == null) return '—';
              return (
                <>
                  <span>{money(detail.suggestedUnitPrice)}</span>
                  <small className="block text-slate-500">Mức gợi ý</small>
                </>
              );
            },
          },
          {
            key: 'actor',
            label: 'Người cập nhật',
            render: (r: RateChange) => r.actor?.fullName || 'Hệ thống',
          },
        ]}
      />
    </section>
  );
}
