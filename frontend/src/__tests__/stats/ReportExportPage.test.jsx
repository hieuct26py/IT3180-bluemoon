import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import * as AuthContext from '../../context/AuthContext';
import { ReportExportPage } from '../../pages/ReportExportPage';
import { statsService } from '../../services/statsService';
import { v2Service } from '../../services/v2Service';
import { getTodayInVietnam } from '../../utils/date';

const DEFAULT_YEAR = Number(getTodayInVietnam().slice(0, 4)) || new Date().getFullYear();
const PREVIOUS_YEAR = DEFAULT_YEAR - 1;

const BILLING_PERIODS = [
  {
    id: 'bp-12',
    code: '2026-12',
    name: 'Kỳ thu 12/2026',
    status: 'OPEN',
    dueDate: '2026-12-25T00:00:00.000Z',
    _count: { invoices: 45 },
  },
  {
    id: 'bp-11',
    code: '2026-11',
    name: 'Tháng 11',
    status: 'CLOSED',
    dueDate: '2026-11-25T00:00:00.000Z',
    _count: { invoices: 44 },
  },
];

const VOLUNTARY_STATS_RESPONSE = {
  data: {
    totalAmount: 15500000,
    totalContributions: 38,
    campaigns: [
      {
        feeTypeId: 'fee-vol-1',
        code: 'QUY_VI_NGHEO',
        name: 'Quỹ Vì người nghèo',
        isActive: true,
        participatingHouseholds: 24,
        contributionCount: 24,
        totalAmount: 9500000,
      },
      {
        feeTypeId: 'fee-vol-2',
        code: 'QUY_KHUYEN_HOC',
        name: 'Quỹ Khuyến học',
        isActive: false,
        participatingHouseholds: 14,
        contributionCount: 14,
        totalAmount: 6000000,
      },
    ],
  },
  meta: null,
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

describe('ReportExportPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(statsService, 'getVoluntaryStats').mockResolvedValue(VOLUNTARY_STATS_RESPONSE);
  });

  it('renders monthly export section and voluntary fund summary table', async () => {
    render(<ReportExportPage />);

    expect(screen.getByText('Xuất Báo cáo Excel / CSV')).toBeInTheDocument();
    expect(await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Tháng 11 (2026-11)' })).toBeInTheDocument();
    expect(screen.getByText('Đang mở thu')).toBeInTheDocument();
    expect(screen.getByText('Số hóa đơn: 45')).toBeInTheDocument();

    const summaryRegion = await screen.findByLabelText('Tóm tắt quỹ tự nguyện');
    expect(within(summaryRegion).getByText('15.500.000 đ')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('38')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('2')).toBeInTheDocument();

    const table = screen.getByRole('table');
    expect(within(table).getByText('Quỹ Vì người nghèo')).toBeInTheDocument();
    expect(within(table).getByText('QUY_VI_NGHEO')).toBeInTheDocument();
    expect(within(table).getByText('Đang mở')).toBeInTheDocument();
    expect(within(table).getByText('Đã đóng')).toBeInTheDocument();
    expect(within(table).getByText('TỔNG CỘNG')).toBeInTheDocument();

    expect(statsService.getVoluntaryStats).toHaveBeenCalledWith({
      from: `${DEFAULT_YEAR}-01-01`,
      to: `${DEFAULT_YEAR}-12-31`,
    });
  });

  it('exports monthly report in xlsx and csv formats and handles loading, notice, and Blob error', async () => {
    const exportDeferred = createDeferred();
    const errorPayload = JSON.stringify({ error: { message: 'Kỳ thu chưa có dữ liệu hóa đơn.' } });
    const errorBlob = new Blob([errorPayload], { type: 'application/json' });
    errorBlob.text = async () => errorPayload;

    const exportSpy = vi
      .spyOn(statsService, 'exportMonthlyReport')
      .mockImplementationOnce(() => exportDeferred.promise)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce({
        response: {
          data: errorBlob,
        },
      });

    render(<ReportExportPage />);
    expect(await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' })).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Xuất báo cáo tháng/i });
    fireEvent.click(submitBtn);

    expect(screen.getByRole('button', { name: /Đang xuất báo cáo.../i })).toBeDisabled();
    expect(exportSpy).toHaveBeenCalledWith({
      billingPeriodId: 'bp-12',
      format: 'xlsx',
    });

    exportDeferred.resolve(undefined);

    const statusNotice = await screen.findByRole('status');
    expect(
      within(statusNotice).getByText(
        'Đã tải xuống báo cáo thu phí kỳ Kỳ thu 12/2026 (2026-12) định dạng Excel (.xlsx) thành công.'
      )
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Chọn kỳ thu xuất báo cáo'), {
      target: { value: 'bp-11' },
    });
    fireEvent.change(screen.getByLabelText('Chọn định dạng báo cáo tháng'), {
      target: { value: 'csv' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Xuất báo cáo tháng/i }));
    expect(exportSpy).toHaveBeenLastCalledWith({
      billingPeriodId: 'bp-11',
      format: 'csv',
    });
    expect(
      await screen.findByText(
        'Đã tải xuống báo cáo thu phí kỳ Tháng 11 (2026-11) định dạng CSV (.csv) thành công.'
      )
    ).toBeInTheDocument();

    // Third click triggers Blob error response
    fireEvent.click(screen.getByRole('button', { name: /Xuất báo cáo tháng/i }));
    const errorAlert = await screen.findByRole('alert');
    expect(within(errorAlert).getByText('Kỳ thu chưa có dữ liệu hóa đơn.')).toBeInTheDocument();
  });

  it('handles billing period fetch error retry and empty periods state', async () => {
    const periodsSpy = vi
      .spyOn(v2Service, 'getBillingPeriods')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi tải danh sách kỳ thu.' } } },
      })
      .mockResolvedValueOnce({
        data: [],
        meta: { total: 0, page: 1, limit: 100, totalPages: 1 },
      });

    render(<ReportExportPage />);

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi tải danh sách kỳ thu.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByText('Chưa có kỳ thu nào để xuất báo cáo.')).toBeInTheDocument();
    expect(periodsSpy).toHaveBeenCalledTimes(2);
  });

  it('refetches voluntary summary on year change, ignores stale responses, and retries errors without false zero', async () => {
    const prevYearDeferred = createDeferred();
    const allYearsDeferred = createDeferred();

    const voluntarySpy = vi
      .spyOn(statsService, 'getVoluntaryStats')
      .mockImplementation((params) => {
        if (params.from === `${PREVIOUS_YEAR}-01-01`) return prevYearDeferred.promise;
        if (!params.from && !params.to) return allYearsDeferred.promise;
        return Promise.resolve(VOLUNTARY_STATS_RESPONSE);
      });

    render(<ReportExportPage />);
    const table = await screen.findByRole('table');
    expect(within(table).getByText('Quỹ Vì người nghèo')).toBeInTheDocument();

    const yearSelect = screen.getByLabelText('Chọn năm thống kê quỹ tự nguyện');
    fireEvent.change(yearSelect, { target: { value: String(PREVIOUS_YEAR) } });
    fireEvent.change(yearSelect, { target: { value: 'all' } });

    await waitFor(() => {
      expect(voluntarySpy).toHaveBeenCalledWith({
        from: `${PREVIOUS_YEAR}-01-01`,
        to: `${PREVIOUS_YEAR}-12-31`,
      });
      expect(voluntarySpy).toHaveBeenLastCalledWith({});
    });

    allYearsDeferred.resolve({
      data: {
        totalAmount: 5000000,
        totalContributions: 10,
        campaigns: [
          {
            feeTypeId: 'fee-all',
            code: 'QUY_ALL',
            name: 'Quỹ Tổng hợp Toàn thời gian',
            isActive: true,
            participatingHouseholds: 10,
            contributionCount: 10,
            totalAmount: 5000000,
          },
        ],
      },
    });

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(
      within(screen.getByRole('table')).getByText('Quỹ Tổng hợp Toàn thời gian')
    ).toBeInTheDocument();

    // Resolve stale PREVIOUS_YEAR request with empty campaigns after 'all' already resolved
    prevYearDeferred.resolve({
      data: { totalAmount: 0, totalContributions: 0, campaigns: [] },
    });

    await waitFor(() => {
      expect(
        within(screen.getByRole('table')).getByText('Quỹ Tổng hợp Toàn thời gian')
      ).toBeInTheDocument();
      expect(
        screen.queryByText(`Chưa có dữ liệu quỹ tự nguyện cho năm ${PREVIOUS_YEAR}.`)
      ).not.toBeInTheDocument();
    });
  });

  it('keeps voluntary error state separate from empty state and supports retry', async () => {
    const voluntarySpy = vi
      .spyOn(statsService, 'getVoluntaryStats')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi kết nối thống kê quỹ' } } },
      })
      .mockResolvedValueOnce({
        data: { totalAmount: 0, totalContributions: 0, campaigns: [] },
      });

    render(<ReportExportPage />);

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi kết nối thống kê quỹ')).toBeInTheDocument();
    expect(screen.queryByLabelText('Tóm tắt quỹ tự nguyện')).not.toBeInTheDocument();
    expect(
      screen.queryByText(`Chưa có dữ liệu quỹ tự nguyện cho năm ${DEFAULT_YEAR}.`)
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại thống kê quỹ' }));

    expect(
      await screen.findByText(`Chưa có dữ liệu quỹ tự nguyện cho năm ${DEFAULT_YEAR}.`)
    ).toBeInTheDocument();
    expect(voluntarySpy).toHaveBeenCalledTimes(2);
  });

  it('exports voluntary report in xlsx and csv formats with optional feeTypeId and handles errors', async () => {
    const exportDeferred = createDeferred();
    const exportVoluntarySpy = vi
      .spyOn(statsService, 'exportVoluntaryReport')
      .mockImplementationOnce(() => exportDeferred.promise)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Không thể tạo tệp sổ quỹ.' } } },
      });

    render(<ReportExportPage />);
    expect(
      await screen.findByRole('option', { name: 'Quỹ Vì người nghèo (QUY_VI_NGHEO)' })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Chọn quỹ tự nguyện cần xuất'), {
      target: { value: 'fee-vol-1' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Xuất sổ quỹ tự nguyện/i }));

    expect(screen.getByRole('button', { name: /Đang xuất sổ quỹ.../i })).toBeDisabled();
    expect(exportVoluntarySpy).toHaveBeenCalledWith({
      from: `${DEFAULT_YEAR}-01-01`,
      to: `${DEFAULT_YEAR}-12-31`,
      feeTypeId: 'fee-vol-1',
      format: 'xlsx',
    });

    exportDeferred.resolve(undefined);

    const statusNotice = await screen.findByRole('status');
    expect(
      within(statusNotice).getByText(
        `Đã tải xuống sổ góp quỹ tự nguyện (năm ${DEFAULT_YEAR}) định dạng Excel (.xlsx) thành công.`
      )
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Chọn năm thống kê quỹ tự nguyện'), {
      target: { value: 'all' },
    });
    const exportBtn = await screen.findByRole('button', { name: /Xuất sổ quỹ tự nguyện/i });
    await waitFor(() => expect(exportBtn).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText('Chọn định dạng báo cáo quỹ tự nguyện'), {
      target: { value: 'csv' },
    });

    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(exportVoluntarySpy).toHaveBeenLastCalledWith({
        feeTypeId: 'fee-vol-1',
        format: 'csv',
      });
    });
    expect(
      await screen.findByText(
        'Đã tải xuống sổ góp quỹ tự nguyện (tất cả các năm) định dạng CSV (.csv) thành công.'
      )
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xuất sổ quỹ tự nguyện/i }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Không thể tạo tệp sổ quỹ.')).toBeInTheDocument();
  });

  it('disables voluntary export and resets selection when refresh fails after choosing a campaign', async () => {
    vi.spyOn(statsService, 'getVoluntaryStats')
      .mockResolvedValueOnce(VOLUNTARY_STATS_RESPONSE)
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi làm mới quỹ tự nguyện.' } } },
      });
    const exportVoluntarySpy = vi.spyOn(statsService, 'exportVoluntaryReport');

    render(<ReportExportPage />);
    const fundSelect = screen.getByLabelText('Chọn quỹ tự nguyện cần xuất');
    expect(
      await screen.findByRole('option', { name: 'Quỹ Vì người nghèo (QUY_VI_NGHEO)' })
    ).toBeInTheDocument();

    fireEvent.change(fundSelect, { target: { value: 'fee-vol-1' } });
    expect(fundSelect).toHaveValue('fee-vol-1');

    fireEvent.click(screen.getByRole('button', { name: /Làm mới quỹ tự nguyện/i }));

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi làm mới quỹ tự nguyện.')).toBeInTheDocument();
    expect(fundSelect).toHaveValue('');
    expect(fundSelect).toBeDisabled();

    const exportBtn = screen.getByRole('button', { name: /Xuất sổ quỹ tự nguyện/i });
    expect(exportBtn).toBeDisabled();
    fireEvent.click(exportBtn);
    expect(exportVoluntarySpy).not.toHaveBeenCalled();
  });

  it('distinguishes voluntary campaigns with the same name by code and exports selected feeTypeId', async () => {
    vi.spyOn(statsService, 'getVoluntaryStats').mockResolvedValue({
      data: {
        totalAmount: 3000000,
        totalContributions: 6,
        campaigns: [
          {
            feeTypeId: 'fee-a',
            code: 'HT_A',
            name: 'Quỹ hỗ trợ',
            isActive: true,
            participatingHouseholds: 3,
            contributionCount: 3,
            totalAmount: 1000000,
          },
          {
            feeTypeId: 'fee-b',
            code: 'HT_B',
            name: 'Quỹ hỗ trợ',
            isActive: true,
            participatingHouseholds: 3,
            contributionCount: 3,
            totalAmount: 2000000,
          },
        ],
      },
    });
    const exportVoluntarySpy = vi
      .spyOn(statsService, 'exportVoluntaryReport')
      .mockResolvedValueOnce(undefined);

    render(<ReportExportPage />);
    expect(await screen.findByRole('option', { name: 'Quỹ hỗ trợ (HT_A)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Quỹ hỗ trợ (HT_B)' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Chọn quỹ tự nguyện cần xuất'), {
      target: { value: 'fee-b' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Xuất sổ quỹ tự nguyện/i }));

    await waitFor(() => {
      expect(exportVoluntarySpy).toHaveBeenCalledWith({
        from: `${DEFAULT_YEAR}-01-01`,
        to: `${DEFAULT_YEAR}-12-31`,
        feeTypeId: 'fee-b',
        format: 'xlsx',
      });
    });
  });
});

describe('App route permissions for /reports/export', () => {
  const renderAppAtReportExport = (user) => {
    vi.spyOn(AuthContext, 'AuthProvider').mockImplementation(({ children }) => children);
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user,
      sessionStatus: 'authenticated',
      login: vi.fn(),
      logout: vi.fn(),
      retrySession: vi.fn(),
    });
    window.history.pushState({}, '', '/reports/export');
    return render(<App />);
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('allows ACCOUNTANT to access /reports/export via App router', async () => {
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(statsService, 'getVoluntaryStats').mockResolvedValue(VOLUNTARY_STATS_RESPONSE);

    try {
      renderAppAtReportExport({ fullName: 'Kế toán A', role: 'ACCOUNTANT' });

      expect(await screen.findByText('Xuất Báo cáo Excel / CSV')).toBeInTheDocument();
      const table = await screen.findByRole('table');
      expect(within(table).getByText('Quỹ Vì người nghèo')).toBeInTheDocument();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });

  it('redirects STAFF away from /reports/export to Dashboard', async () => {
    const periodsSpy = vi.spyOn(v2Service, 'getBillingPeriods');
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
      renderAppAtReportExport({ fullName: 'Cán bộ B', role: 'STAFF' });

      expect(await screen.findByText('Tổng quan hệ thống BlueMoon')).toBeInTheDocument();
      expect(screen.queryByText('Xuất Báo cáo Excel / CSV')).not.toBeInTheDocument();
      expect(periodsSpy).not.toHaveBeenCalled();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });
});
