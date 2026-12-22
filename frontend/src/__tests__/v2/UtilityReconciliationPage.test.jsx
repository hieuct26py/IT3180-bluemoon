import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import * as AuthContext from '../../context/AuthContext';
import { UtilityReconciliationPage } from '../../pages/UtilityReconciliationPage';
import { statsService } from '../../services/statsService';
import { v2Service } from '../../services/v2Service';

const BILLING_PERIODS = [
  { id: 'bp-12', code: '2026-12', name: 'Kỳ thu 12/2026', status: 'OPEN' },
  { id: 'bp-11', code: '2026-11', name: 'Tháng 11', status: 'CLOSED' },
];

const V2_SUMMARY_RESPONSE = {
  data: {
    parking: {
      activeVehicles: 30,
      motorbikeCount: 20,
      carCount: 10,
      totalDue: 13400000,
      totalCollected: 10000000,
      totalOutstanding: 3400000,
    },
    utilities: {
      totalAmount: 18500000,
      totalCount: 42,
      byType: [
        {
          utilityType: 'ELECTRICITY',
          count: 20,
          totalAmount: 12000000,
          importedAmount: 2000000,
          billedAmount: 4000000,
          paidAmount: 6000000,
        },
        {
          utilityType: 'WATER',
          count: 15,
          totalAmount: 4500000,
          importedAmount: 500000,
          billedAmount: 1500000,
          paidAmount: 2500000,
        },
        {
          utilityType: 'INTERNET',
          count: 7,
          totalAmount: 2000000,
          importedAmount: 0,
          billedAmount: 500000,
          paidAmount: 1500000,
        },
      ],
      byStatus: [
        { status: 'IMPORTED', count: 5, totalAmount: 2500000 },
        { status: 'BILLED', count: 14, totalAmount: 6000000 },
        { status: 'PAID', count: 23, totalAmount: 10000000 },
      ],
    },
    items: [
      {
        id: 'ub-1',
        apartmentCode: '601',
        utilityType: 'ELECTRICITY',
        status: 'PAID',
        amount: 650000,
      },
    ],
  },
};

const EMPTY_V2_SUMMARY = {
  data: {
    parking: {
      activeVehicles: 0,
      motorbikeCount: 0,
      carCount: 0,
      totalDue: 0,
      totalCollected: 0,
      totalOutstanding: 0,
    },
    utilities: {
      totalAmount: 0,
      totalCount: 0,
      byType: [],
      byStatus: [],
    },
  },
};

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <UtilityReconciliationPage />
    </MemoryRouter>
  );
}

describe('UtilityReconciliationPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
  });

  it('renders separated BQT parking revenue and pass-through utility totals, status/type breakdown, and apartment rows', async () => {
    const summarySpy = vi
      .spyOn(v2Service, 'getV2SummaryStats')
      .mockResolvedValue(V2_SUMMARY_RESPONSE);

    renderPage();

    expect(screen.getByText('Đối soát Thu hộ & Doanh thu BQT (v2.0)')).toBeInTheDocument();
    expect(screen.getByText(/Nguyên tắc hạch toán tách bạch:/i)).toBeInTheDocument();
    expect(await screen.findByText('30 xe')).toBeInTheDocument();
    expect(summarySpy).toHaveBeenCalledWith({});

    const parkingSection = screen.getByRole('region', { name: 'Doanh thu BQT — Phí gửi xe' });
    expect(within(parkingSection).getByText('Xe máy: 20 • Ô tô: 10')).toBeInTheDocument();
    expect(within(parkingSection).getByText('13.400.000 đ')).toBeInTheDocument();
    expect(within(parkingSection).getByText('10.000.000 đ')).toBeInTheDocument();
    expect(within(parkingSection).getByText('3.400.000 đ')).toBeInTheDocument();

    const utilitySection = screen.getByRole('region', { name: 'Thu hộ Điện – Nước – Internet' });
    expect(within(utilitySection).getByText('18.500.000 đ')).toBeInTheDocument();
    expect(within(utilitySection).getByText('42 phiếu')).toBeInTheDocument();
    expect(within(utilitySection).getByText('IMPORTED')).toBeInTheDocument();
    expect(within(utilitySection).getByText('BILLED')).toBeInTheDocument();
    expect(within(utilitySection).getByText('PAID')).toBeInTheDocument();

    const byTypeSection = screen.getByRole('region', {
      name: 'Chi tiết Thu hộ theo Loại dịch vụ',
    });
    expect(within(byTypeSection).getByText('Tiền điện')).toBeInTheDocument();
    expect(within(byTypeSection).getByText('Tiền nước')).toBeInTheDocument();
    expect(within(byTypeSection).getByText('Internet')).toBeInTheDocument();
    expect(within(byTypeSection).getByText('TỔNG CỘNG THU HỘ')).toBeInTheDocument();
    expect(within(byTypeSection).getByText('18.500.000 đ')).toBeInTheDocument();

    const apartmentSection = screen.getByRole('region', {
      name: 'Bảng kê Thu hộ theo Căn hộ',
    });
    expect(within(apartmentSection).getByText('601')).toBeInTheDocument();
    expect(within(apartmentSection).getByText('650.000 đ')).toBeInTheDocument();
  });

  it('keeps initial error state separate from empty state and supports retry into empty state', async () => {
    const summarySpy = vi
      .spyOn(v2Service, 'getV2SummaryStats')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi tải thống kê đối soát v2.' } } },
      })
      .mockResolvedValueOnce(EMPTY_V2_SUMMARY);

    renderPage();

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi tải thống kê đối soát v2.')).toBeInTheDocument();
    expect(screen.queryByText('Doanh thu BQT — Phí gửi xe')).not.toBeInTheDocument();
    expect(screen.queryByText('Chưa có dữ liệu đối soát v2.0')).not.toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByText('Chưa có dữ liệu đối soát v2.0')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Import bảng kê thu hộ' })).toHaveAttribute(
      'href',
      '/utilities/import'
    );
    expect(summarySpy).toHaveBeenCalledTimes(2);
  });

  it('refetches on billing period change and ignores stale out-of-order responses', async () => {
    const period11Deferred = createDeferred();
    const period12Deferred = createDeferred();

    const summarySpy = vi
      .spyOn(v2Service, 'getV2SummaryStats')
      .mockImplementation((params) => {
        if (params?.billingPeriodId === 'bp-11') return period11Deferred.promise;
        if (params?.billingPeriodId === 'bp-12') return period12Deferred.promise;
        return Promise.resolve(V2_SUMMARY_RESPONSE);
      });

    renderPage();
    expect(await screen.findByText('30 xe')).toBeInTheDocument();

    const periodSelect = screen.getByLabelText('Chọn kỳ thu đối soát');
    fireEvent.change(periodSelect, { target: { value: 'bp-11' } });
    fireEvent.change(periodSelect, { target: { value: 'bp-12' } });

    await waitFor(() => {
      expect(summarySpy).toHaveBeenCalledWith({ billingPeriodId: 'bp-11' });
      expect(summarySpy).toHaveBeenLastCalledWith({ billingPeriodId: 'bp-12' });
    });

    period12Deferred.resolve({
      data: {
        parking: {
          activeVehicles: 45,
          motorbikeCount: 30,
          carCount: 15,
          totalDue: 20100000,
          totalCollected: 15000000,
          totalOutstanding: 5100000,
        },
        utilities: {
          totalAmount: 9000000,
          totalCount: 18,
          byType: [],
          byStatus: [],
        },
      },
    });

    expect(await screen.findByText('45 xe')).toBeInTheDocument();

    // Resolve stale bp-11 response with empty data; UI must remain on bp-12
    period11Deferred.resolve(EMPTY_V2_SUMMARY);

    await waitFor(() => {
      expect(screen.getByText('45 xe')).toBeInTheDocument();
      expect(screen.queryByText('Chưa có dữ liệu đối soát v2.0')).not.toBeInTheDocument();
    });
  });

  it('exports reconciliation report in xlsx and csv formats and handles Blob error responses', async () => {
    vi.spyOn(v2Service, 'getV2SummaryStats').mockResolvedValue(V2_SUMMARY_RESPONSE);
    const exportDeferred = createDeferred();
    const errorPayload = JSON.stringify({ error: { message: 'Không thể xuất file đối soát.' } });
    const errorBlob = new Blob([errorPayload], { type: 'application/json' });
    errorBlob.text = async () => errorPayload;

    const exportSpy = vi
      .spyOn(v2Service, 'exportUtilitiesReport')
      .mockImplementationOnce(() => exportDeferred.promise)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce({ response: { data: errorBlob } });

    renderPage();
    expect(await screen.findByText('30 xe')).toBeInTheDocument();
    await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' });

    fireEvent.click(screen.getByRole('button', { name: /Xuất bảng đối soát/i }));
    expect(screen.getByRole('button', { name: /Đang xuất bảng đối soát.../i })).toBeDisabled();
    expect(exportSpy).toHaveBeenCalledWith({ format: 'xlsx' });

    exportDeferred.resolve(undefined);

    const statusNotice = await screen.findByRole('status');
    expect(
      within(statusNotice).getByText(
        'Đã tải xuống bảng đối soát thu hộ định dạng Excel (.xlsx) thành công.'
      )
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Chọn kỳ thu đối soát'), {
      target: { value: 'bp-12' },
    });
    fireEvent.change(screen.getByLabelText('Chọn định dạng bảng đối soát'), {
      target: { value: 'csv' },
    });
    await screen.findByText('30 xe');

    fireEvent.click(screen.getByRole('button', { name: /Xuất bảng đối soát/i }));
    expect(exportSpy).toHaveBeenLastCalledWith({
      billingPeriodId: 'bp-12',
      format: 'csv',
    });
    expect(
      await screen.findByText(
        'Đã tải xuống bảng đối soát thu hộ kỳ Kỳ thu 12/2026 (2026-12) định dạng CSV (.csv) thành công.'
      )
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xuất bảng đối soát/i }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Không thể xuất file đối soát.')).toBeInTheDocument();
  });

  it('allows reloading billing periods if initial period fetch fails', async () => {
    const periodsSpy = vi
      .spyOn(v2Service, 'getBillingPeriods')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi tải kỳ thu.' } } },
      })
      .mockResolvedValueOnce({
        data: BILLING_PERIODS,
        meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
      });
    vi.spyOn(v2Service, 'getV2SummaryStats').mockResolvedValue(V2_SUMMARY_RESPONSE);

    renderPage();

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi tải kỳ thu.')).toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Tải lại kỳ thu' }));
    expect(
      await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' })
    ).toBeInTheDocument();
    expect(periodsSpy).toHaveBeenCalledTimes(2);
  });
});

describe('App route permissions for /utilities/reconciliation', () => {
  const renderAppAtReconciliation = (user) => {
    vi.spyOn(AuthContext, 'AuthProvider').mockImplementation(({ children }) => children);
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user,
      sessionStatus: 'authenticated',
      login: vi.fn(),
      logout: vi.fn(),
      retrySession: vi.fn(),
    });
    window.history.pushState({}, '', '/utilities/reconciliation');
    return render(<App />);
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('allows ADMIN to access /utilities/reconciliation via App router', async () => {
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'getV2SummaryStats').mockResolvedValue(V2_SUMMARY_RESPONSE);

    try {
      renderAppAtReconciliation({ fullName: 'Trưởng BQT', role: 'ADMIN' });

      expect(await screen.findByText('Đối soát Thu hộ & Doanh thu BQT (v2.0)')).toBeInTheDocument();
      expect(await screen.findByText('30 xe')).toBeInTheDocument();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });

  it('redirects STAFF away from /utilities/reconciliation to Dashboard', async () => {
    const v2SummarySpy = vi.spyOn(v2Service, 'getV2SummaryStats');
    vi.spyOn(statsService, 'getDashboardStats').mockResolvedValue({
      data: {
        totalApartments: 50,
        occupiedApartments: 40,
        vacantApartments: 10,
        activeHouseholds: 38,
        activeResidents: 120,
        activeVehicles: 55,
        totalDue: 0,
        totalCollected: 0,
        totalOutstanding: 0,
        completionRate: 0,
        latestPeriod: null,
        voluntaryTotal: 0,
      },
    });
    vi.spyOn(statsService, 'getStatsByPeriod').mockResolvedValue({ data: { periods: [] } });
    vi.spyOn(statsService, 'getVoluntaryStats').mockResolvedValue({ data: { campaigns: [] } });

    try {
      renderAppAtReconciliation({ fullName: 'Cán bộ B', role: 'STAFF' });

      expect(await screen.findByText('Tổng quan hệ thống BlueMoon')).toBeInTheDocument();
      expect(
        screen.queryByText('Đối soát Thu hộ & Doanh thu BQT (v2.0)')
      ).not.toBeInTheDocument();
      expect(v2SummarySpy).not.toHaveBeenCalled();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });
});
