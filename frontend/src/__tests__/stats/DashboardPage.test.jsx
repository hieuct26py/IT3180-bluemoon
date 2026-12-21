import { cloneElement, isValidElement } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '../../pages/DashboardPage';
import * as AuthContext from '../../context/AuthContext';
import { statsService } from '../../services/statsService';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    ResponsiveContainer: ({ children, initialDimension }) => {
      const width = initialDimension?.width || 520;
      const height = initialDimension?.height || 288;
      return (
        <div className="recharts-responsive-container" style={{ width, height }}>
          {isValidElement(children) ? cloneElement(children, { width, height }) : children}
        </div>
      );
    },
  };
});

const CURRENT_YEAR = new Date().getFullYear();
const PREVIOUS_YEAR = CURRENT_YEAR - 1;

const DASHBOARD_STATS_RESPONSE = {
  data: {
    totalApartments: 50,
    occupiedApartments: 45,
    vacantApartments: 5,
    activeHouseholds: 42,
    activeResidents: 138,
    activeVehicles: 64,
    totalDue: 120000000,
    totalCollected: 96000000,
    totalOutstanding: 24000000,
    completionRate: 80,
    latestPeriod: {
      id: 'bp-12',
      code: '2026-12',
      name: 'Kỳ thu 12/2026',
    },
    voluntaryTotal: 15500000,
  },
  meta: null,
};

const PERIOD_STATS_RESPONSE = {
  data: {
    periods: [
      {
        billingPeriodId: 'bp-11',
        code: `${CURRENT_YEAR}-11`,
        name: `Tháng 11/${CURRENT_YEAR}`,
        year: CURRENT_YEAR,
        month: 11,
        totalDue: 55000000,
        totalCollected: 50000000,
        totalOutstanding: 5000000,
        completionRate: 90.9,
      },
      {
        billingPeriodId: 'bp-12',
        code: `${CURRENT_YEAR}-12`,
        name: `Tháng 12/${CURRENT_YEAR}`,
        year: CURRENT_YEAR,
        month: 12,
        totalDue: 65000000,
        totalCollected: 46000000,
        totalOutstanding: 19000000,
        completionRate: 70.8,
      },
    ],
  },
  meta: null,
};

const VOLUNTARY_STATS_RESPONSE = {
  data: {
    totalAmount: 15500000,
    totalContributions: 38,
    campaigns: [
      {
        feeTypeId: 'fee-vol-1',
        code: 'QUY_VI_NGHEO',
        name: 'Quỹ Vì người nghèo',
        totalAmount: 9500000,
        participatingHouseholds: 24,
      },
      {
        feeTypeId: 'fee-vol-2',
        code: 'QUY_KHUYEN_HOC',
        name: 'Quỹ Khuyến học',
        totalAmount: 6000000,
        participatingHouseholds: 14,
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

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { role: 'ADMIN', fullName: 'Quản trị viên' },
    });
  });

  it('renders KPI overview cards and Recharts period & voluntary charts', async () => {
    const dashboardSpy = vi
      .spyOn(statsService, 'getDashboardStats')
      .mockResolvedValue(DASHBOARD_STATS_RESPONSE);
    const periodSpy = vi
      .spyOn(statsService, 'getStatsByPeriod')
      .mockResolvedValue(PERIOD_STATS_RESPONSE);
    const voluntarySpy = vi
      .spyOn(statsService, 'getVoluntaryStats')
      .mockResolvedValue(VOLUNTARY_STATS_RESPONSE);

    render(<DashboardPage />);

    expect(screen.getByText('Tổng quan hệ thống BlueMoon')).toBeInTheDocument();
    expect(screen.getByText('Đang tải dữ liệu tổng quan...')).toBeInTheDocument();

    expect(await screen.findByText('45 / 50')).toBeInTheDocument();
    expect(screen.getByText('Còn trống: 5 căn hộ')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('138')).toBeInTheDocument();
    expect(screen.getByText('64')).toBeInTheDocument();

    expect(screen.getByText('120.000.000 đ')).toBeInTheDocument();
    expect(screen.getByText('96.000.000 đ')).toBeInTheDocument();
    expect(screen.getByText('24.000.000 đ')).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();
    expect(screen.getByText('Kỳ thu: Kỳ thu 12/2026')).toBeInTheDocument();
    expect(screen.getByText('15.500.000 đ')).toBeInTheDocument();

    expect(dashboardSpy).toHaveBeenCalledTimes(1);
    expect(periodSpy).toHaveBeenCalledWith({ year: CURRENT_YEAR });
    expect(voluntarySpy).toHaveBeenCalledWith({
      from: `${CURRENT_YEAR}-01-01`,
      to: `${CURRENT_YEAR}-12-31`,
    });

    const periodChart = await screen.findByTestId('period-revenue-chart');
    expect(periodChart).toBeInTheDocument();
    expect(within(periodChart).getByText('Phải thu')).toBeInTheDocument();
    expect(within(periodChart).getByText('Đã thu')).toBeInTheDocument();
    expect(within(periodChart).getByText('Còn nợ')).toBeInTheDocument();

    const voluntaryChart = await screen.findByTestId('voluntary-fund-chart');
    expect(voluntaryChart).toBeInTheDocument();
    expect(within(voluntaryChart).getByText('Tổng đóng góp')).toBeInTheDocument();
    expect(within(voluntaryChart).getByText('Quỹ Vì người nghèo')).toBeInTheDocument();
    expect(within(voluntaryChart).getByText('Quỹ Khuyến học')).toBeInTheDocument();

    expect((await screen.findAllByText('Quỹ Vì người nghèo')).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('24 hộ tham gia')).toBeInTheDocument();
    expect(screen.getByText('9.500.000 đ')).toBeInTheDocument();
    expect(screen.getAllByText('Quỹ Khuyến học').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('14 hộ tham gia')).toBeInTheDocument();
    expect(screen.getByText('6.000.000 đ')).toBeInTheDocument();
  });

  it('shows empty messages when selected year has no period or voluntary data', async () => {
    vi.spyOn(statsService, 'getDashboardStats').mockResolvedValue(DASHBOARD_STATS_RESPONSE);
    vi.spyOn(statsService, 'getStatsByPeriod').mockResolvedValue({ data: { periods: [] } });
    vi.spyOn(statsService, 'getVoluntaryStats').mockResolvedValue({ data: { campaigns: [] } });

    render(<DashboardPage />);

    expect(
      await screen.findByText(`Chưa có dữ liệu kỳ thu cho năm ${CURRENT_YEAR}.`)
    ).toBeInTheDocument();
    expect(
      await screen.findByText(`Chưa có dữ liệu đóng góp quỹ tự nguyện cho năm ${CURRENT_YEAR}.`)
    ).toBeInTheDocument();
    expect(screen.queryByTestId('period-revenue-chart')).not.toBeInTheDocument();
    expect(screen.queryByTestId('voluntary-fund-chart')).not.toBeInTheDocument();
  });

  it('refetches period and voluntary charts when year filter changes and ignores stale responses', async () => {
    const dashboardSpy = vi
      .spyOn(statsService, 'getDashboardStats')
      .mockResolvedValue(DASHBOARD_STATS_RESPONSE);

    const prevYearPeriodDeferred = createDeferred();
    const currentYearPeriodDeferred = createDeferred();

    const periodSpy = vi
      .spyOn(statsService, 'getStatsByPeriod')
      .mockImplementation(({ year }) => {
        if (year === PREVIOUS_YEAR) return prevYearPeriodDeferred.promise;
        if (year === CURRENT_YEAR) {
          return periodSpy.mock.calls.length === 1
            ? Promise.resolve(PERIOD_STATS_RESPONSE)
            : currentYearPeriodDeferred.promise;
        }
        return Promise.resolve({ data: { periods: [] } });
      });

    const voluntarySpy = vi
      .spyOn(statsService, 'getVoluntaryStats')
      .mockImplementation(({ from }) => {
        if (from === `${PREVIOUS_YEAR}-01-01`) {
          return Promise.resolve({
            data: {
              campaigns: [
                {
                  feeTypeId: 'fee-prev',
                  name: `Quỹ năm ${PREVIOUS_YEAR}`,
                  totalAmount: 4200000,
                  participatingHouseholds: 10,
                },
              ],
            },
          });
        }
        return Promise.resolve(VOLUNTARY_STATS_RESPONSE);
      });

    render(<DashboardPage />);

    expect(await screen.findByTestId('period-revenue-chart')).toBeInTheDocument();
    expect(dashboardSpy).toHaveBeenCalledTimes(1);

    const yearSelect = screen.getByLabelText('Chọn năm thống kê');
    fireEvent.change(yearSelect, { target: { value: String(PREVIOUS_YEAR) } });

    expect(
      screen.getByText(`Doanh thu & công nợ theo kỳ thu (${PREVIOUS_YEAR})`)
    ).toBeInTheDocument();
    expect(
      screen.getByText(`Tổng hợp Quỹ tự nguyện (${PREVIOUS_YEAR})`)
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(periodSpy).toHaveBeenCalledWith({ year: PREVIOUS_YEAR });
      expect(voluntarySpy).toHaveBeenCalledWith({
        from: `${PREVIOUS_YEAR}-01-01`,
        to: `${PREVIOUS_YEAR}-12-31`,
      });
    });

    // Switch back to CURRENT_YEAR before PREVIOUS_YEAR period request resolves
    fireEvent.change(yearSelect, { target: { value: String(CURRENT_YEAR) } });

    currentYearPeriodDeferred.resolve({
      data: {
        periods: [
          {
            billingPeriodId: 'bp-fresh',
            name: 'Kỳ mới nhất',
            totalDue: 10000000,
            totalCollected: 9000000,
            totalOutstanding: 1000000,
          },
        ],
      },
    });

    expect((await screen.findAllByText('Quỹ Vì người nghèo')).length).toBeGreaterThanOrEqual(1);

    // Resolve stale PREVIOUS_YEAR request after switching away
    prevYearPeriodDeferred.resolve({
      data: { periods: [] },
    });

    await waitFor(() => {
      expect(screen.getByTestId('period-revenue-chart')).toBeInTheDocument();
      expect(
        screen.queryByText(`Chưa có dữ liệu kỳ thu cho năm ${CURRENT_YEAR}.`)
      ).not.toBeInTheDocument();
    });
    expect(dashboardSpy).toHaveBeenCalledTimes(1);
  });

  it('handles KPI error retry and chart error retry independently', async () => {
    const dashboardSpy = vi
      .spyOn(statsService, 'getDashboardStats')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi tải KPI tổng quan' } } },
      })
      .mockResolvedValueOnce(DASHBOARD_STATS_RESPONSE);

    const periodSpy = vi
      .spyOn(statsService, 'getStatsByPeriod')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi tải dữ liệu kỳ thu' } } },
      })
      .mockResolvedValue(PERIOD_STATS_RESPONSE);

    const voluntarySpy = vi
      .spyOn(statsService, 'getVoluntaryStats')
      .mockResolvedValue(VOLUNTARY_STATS_RESPONSE);

    render(<DashboardPage />);

    expect(await screen.findByText('Lỗi tải KPI tổng quan')).toBeInTheDocument();
    expect(screen.queryByText('Tổng công nợ tồn')).not.toBeInTheDocument();
    expect(screen.queryByText('0 đ')).not.toBeInTheDocument();

    expect(await screen.findByText('Lỗi tải dữ liệu kỳ thu')).toBeInTheDocument();
    expect(
      screen.queryByText(`Chưa có dữ liệu kỳ thu cho năm ${CURRENT_YEAR}.`)
    ).not.toBeInTheDocument();
    // Voluntary chart still renders even when period chart failed
    expect((await screen.findAllByText('Quỹ Vì người nghèo')).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('45 / 50')).toBeInTheDocument();
    expect(screen.queryByText('Lỗi tải KPI tổng quan')).not.toBeInTheDocument();
    expect(dashboardSpy).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại biểu đồ kỳ thu' }));
    expect(await screen.findByTestId('period-revenue-chart')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText('Lỗi tải dữ liệu kỳ thu')).not.toBeInTheDocument();
    });
    expect(periodSpy).toHaveBeenCalledTimes(2);
    expect(voluntarySpy).toHaveBeenCalledTimes(1);
  });

  it('keeps genuine zero KPI values distinct from failed initial load', async () => {
    vi.spyOn(statsService, 'getDashboardStats').mockResolvedValue({
      data: {
        totalApartments: 10,
        occupiedApartments: 0,
        vacantApartments: 10,
        activeHouseholds: 0,
        activeResidents: 0,
        activeVehicles: 0,
        totalDue: 0,
        totalCollected: 0,
        totalOutstanding: 0,
        completionRate: 0,
        latestPeriod: { name: 'Tháng 12/2026' },
        voluntaryTotal: 0,
      },
    });
    vi.spyOn(statsService, 'getStatsByPeriod').mockResolvedValue({ data: { periods: [] } });
    vi.spyOn(statsService, 'getVoluntaryStats').mockResolvedValue({ data: { campaigns: [] } });

    render(<DashboardPage />);

    expect(await screen.findByText('Tổng công nợ tồn')).toBeInTheDocument();
    expect(screen.getAllByText('0 đ')).toHaveLength(4);
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('Kỳ thu: Tháng 12/2026')).toBeInTheDocument();
  });

  it('does not fall back completionRate to all-period totals when missing', async () => {
    vi.spyOn(statsService, 'getDashboardStats').mockResolvedValue({
      data: {
        totalApartments: 20,
        occupiedApartments: 15,
        vacantApartments: 5,
        activeHouseholds: 15,
        activeResidents: 40,
        activeVehicles: 10,
        totalDue: 200,
        totalCollected: 100,
        totalOutstanding: 100,
        latestPeriod: { name: 'Tháng 12' },
        voluntaryTotal: 0,
      },
    });
    vi.spyOn(statsService, 'getStatsByPeriod').mockResolvedValue({ data: { periods: [] } });
    vi.spyOn(statsService, 'getVoluntaryStats').mockResolvedValue({ data: { campaigns: [] } });

    render(<DashboardPage />);

    expect(await screen.findByText('Tỷ lệ hoàn thành kỳ gần nhất')).toBeInTheDocument();
    expect(screen.queryByText('50%')).not.toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('Kỳ thu: Tháng 12 (chưa có số liệu)')).toBeInTheDocument();
  });

  it('derives missing completionRate only from latestPeriod amounts', async () => {
    vi.spyOn(statsService, 'getDashboardStats').mockResolvedValue({
      data: {
        totalApartments: 20,
        occupiedApartments: 15,
        vacantApartments: 5,
        activeHouseholds: 15,
        activeResidents: 40,
        activeVehicles: 10,
        totalDue: 200,
        totalCollected: 100,
        totalOutstanding: 100,
        latestPeriod: { name: 'Tháng 12', totalDue: 400, totalCollected: 100 },
        voluntaryTotal: 0,
      },
    });
    vi.spyOn(statsService, 'getStatsByPeriod').mockResolvedValue({ data: { periods: [] } });
    vi.spyOn(statsService, 'getVoluntaryStats').mockResolvedValue({ data: { campaigns: [] } });

    render(<DashboardPage />);

    expect(await screen.findByText('25%')).toBeInTheDocument();
    expect(screen.queryByText('50%')).not.toBeInTheDocument();
    expect(screen.getByText('Kỳ thu: Tháng 12')).toBeInTheDocument();
  });

  it('shows voluntary chart error without empty message while keeping period chart', async () => {
    vi.spyOn(statsService, 'getDashboardStats').mockResolvedValue(DASHBOARD_STATS_RESPONSE);
    vi.spyOn(statsService, 'getStatsByPeriod').mockResolvedValue(PERIOD_STATS_RESPONSE);
    const voluntarySpy = vi
      .spyOn(statsService, 'getVoluntaryStats')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi tải dữ liệu quỹ' } } },
      })
      .mockResolvedValueOnce(VOLUNTARY_STATS_RESPONSE);

    render(<DashboardPage />);

    expect(await screen.findByTestId('period-revenue-chart')).toBeInTheDocument();
    expect(await screen.findByText('Lỗi tải dữ liệu quỹ')).toBeInTheDocument();
    expect(
      screen.queryByText(`Chưa có dữ liệu đóng góp quỹ tự nguyện cho năm ${CURRENT_YEAR}.`)
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại biểu đồ quỹ' }));
    expect(await screen.findByTestId('voluntary-fund-chart')).toBeInTheDocument();
    expect(voluntarySpy).toHaveBeenCalledTimes(2);
  });

  it('refreshes both KPI and chart datasets when clicking Làm mới', async () => {
    const dashboardSpy = vi
      .spyOn(statsService, 'getDashboardStats')
      .mockResolvedValue(DASHBOARD_STATS_RESPONSE);
    const periodSpy = vi
      .spyOn(statsService, 'getStatsByPeriod')
      .mockResolvedValue(PERIOD_STATS_RESPONSE);
    const voluntarySpy = vi
      .spyOn(statsService, 'getVoluntaryStats')
      .mockResolvedValue(VOLUNTARY_STATS_RESPONSE);

    render(<DashboardPage />);
    expect(await screen.findByText('45 / 50')).toBeInTheDocument();
    expect(await screen.findByTestId('period-revenue-chart')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Làm mới/i }));

    await waitFor(() => {
      expect(dashboardSpy).toHaveBeenCalledTimes(2);
      expect(periodSpy).toHaveBeenCalledTimes(2);
      expect(voluntarySpy).toHaveBeenCalledTimes(2);
    });
  });

  it('loads and displays charts for ACCOUNTANT with date range filter for voluntary stats', async () => {
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { role: 'ACCOUNTANT', fullName: 'Kế toán' },
    });
    vi.spyOn(statsService, 'getDashboardStats').mockResolvedValue(DASHBOARD_STATS_RESPONSE);
    const periodSpy = vi
      .spyOn(statsService, 'getStatsByPeriod')
      .mockResolvedValue(PERIOD_STATS_RESPONSE);
    const voluntarySpy = vi
      .spyOn(statsService, 'getVoluntaryStats')
      .mockResolvedValue(VOLUNTARY_STATS_RESPONSE);

    render(<DashboardPage />);

    expect(await screen.findByTestId('period-revenue-chart')).toBeInTheDocument();
    expect(await screen.findByTestId('voluntary-fund-chart')).toBeInTheDocument();
    expect(periodSpy).toHaveBeenCalledWith({ year: CURRENT_YEAR });
    expect(voluntarySpy).toHaveBeenCalledWith({
      from: `${CURRENT_YEAR}-01-01`,
      to: `${CURRENT_YEAR}-12-31`,
    });
  });

  it('keeps KPI overview cards for STAFF without calling or rendering chart APIs', async () => {
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { role: 'STAFF', fullName: 'Cán bộ' },
    });
    const dashboardSpy = vi
      .spyOn(statsService, 'getDashboardStats')
      .mockResolvedValue(DASHBOARD_STATS_RESPONSE);
    const periodSpy = vi.spyOn(statsService, 'getStatsByPeriod');
    const voluntarySpy = vi.spyOn(statsService, 'getVoluntaryStats');

    render(<DashboardPage />);

    expect(await screen.findByText('45 / 50')).toBeInTheDocument();
    expect(screen.getByText('120.000.000 đ')).toBeInTheDocument();
    expect(screen.getByText('15.500.000 đ')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Biểu đồ thống kê thu phí và quỹ tự nguyện' })
    ).not.toBeInTheDocument();
    expect(periodSpy).not.toHaveBeenCalled();
    expect(voluntarySpy).not.toHaveBeenCalled();

    const refreshButton = screen.getByRole('button', { name: /Làm mới/i });
    expect(refreshButton).not.toBeDisabled();
    fireEvent.click(refreshButton);

    await waitFor(() => {
      expect(dashboardSpy).toHaveBeenCalledTimes(2);
    });
    expect(periodSpy).not.toHaveBeenCalled();
    expect(voluntarySpy).not.toHaveBeenCalled();
  });
});
