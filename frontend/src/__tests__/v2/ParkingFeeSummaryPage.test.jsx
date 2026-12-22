import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import * as AuthContext from '../../context/AuthContext';
import { ParkingFeeSummaryPage } from '../../pages/ParkingFeeSummaryPage';
import { statsService } from '../../services/statsService';
import { v2Service } from '../../services/v2Service';

const BILLING_PERIODS_PAGE_1 = [
  {
    id: 'bp-closed',
    code: '2026-11',
    name: 'Kỳ thu 11/2026',
    status: 'CLOSED',
    dueDate: '2026-11-30T00:00:00.000Z',
  },
  {
    id: 'bp-open',
    code: '2026-12',
    name: 'Kỳ thu 12/2026',
    status: 'OPEN',
    dueDate: '2026-12-31T00:00:00.000Z',
  },
];

const BILLING_PERIODS_PAGE_2 = [
  {
    id: 'bp-next',
    code: '2027-01',
    name: 'Tháng 1',
    status: 'OPEN',
    dueDate: '2027-01-31T00:00:00.000Z',
  },
];

const VEHICLES_PAGE_1 = [
  {
    id: 'veh-1',
    householdId: 'hh-1',
    licensePlate: '29A-123.45',
    vehicleType: 'CAR',
    isActive: true,
    household: {
      id: 'hh-1',
      householdCode: 'HK-601',
      apartment: { code: '601' },
      headResident: { fullName: 'Nguyễn Văn An' },
    },
  },
  {
    id: 'veh-2',
    householdId: 'hh-1',
    licensePlate: '29B1-222.33',
    vehicleType: 'MOTORBIKE',
    isActive: true,
    household: {
      id: 'hh-1',
      householdCode: 'HK-601',
      apartment: { code: '601' },
      headResident: { fullName: 'Nguyễn Văn An' },
    },
  },
];

const VEHICLES_PAGE_2 = [
  {
    id: 'veh-3',
    householdId: 'hh-2',
    licensePlate: '29C1-444.55',
    vehicleType: 'MOTORBIKE',
    isActive: true,
    household: {
      id: 'hh-2',
      householdCode: 'HK-1202',
      apartment: { code: '1202' },
      headResident: { fullName: 'Trần Thị Bình' },
    },
  },
  {
    id: 'veh-inactive',
    householdId: 'hh-2',
    licensePlate: '29D1-999.00',
    vehicleType: 'CAR',
    isActive: false,
    household: {
      id: 'hh-2',
      householdCode: 'HK-1202',
      apartment: { code: '1202' },
      headResident: { fullName: 'Trần Thị Bình' },
    },
  },
];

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
      <ParkingFeeSummaryPage />
    </MemoryRouter>
  );
}

const DEFAULT_PARKING_FEE_TYPES = {
  data: [
    {
      id: 'ft-parking-motorbike',
      code: 'PARKING_MOTORBIKE',
      name: 'Phí gửi xe máy',
      category: 'PARKING',
      unitPrice: 70000,
      isActive: true,
    },
    {
      id: 'ft-parking-car',
      code: 'PARKING_CAR',
      name: 'Phí gửi ô tô',
      category: 'PARKING',
      unitPrice: 1200000,
      isActive: true,
    },
  ],
  meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
};

describe('ParkingFeeSummaryPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Kế toán B', role: 'ACCOUNTANT' },
    });
    vi.spyOn(v2Service, 'getFeeTypes').mockResolvedValue(DEFAULT_PARKING_FEE_TYPES);
  });

  it('auto-selects first OPEN period, loads paginated periods and vehicles, and computes breakdown', async () => {
    const periodsSpy = vi
      .spyOn(v2Service, 'getBillingPeriods')
      .mockResolvedValueOnce({
        data: BILLING_PERIODS_PAGE_1,
        meta: { total: 3, page: 1, limit: 100, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: BILLING_PERIODS_PAGE_2,
        meta: { total: 3, page: 2, limit: 100, totalPages: 2 },
      });

    const vehiclesSpy = vi
      .spyOn(v2Service, 'getVehicles')
      .mockResolvedValueOnce({
        data: VEHICLES_PAGE_1,
        meta: { total: 4, page: 1, limit: 100, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: VEHICLES_PAGE_2,
        meta: { total: 4, page: 2, limit: 100, totalPages: 2 },
      });

    renderPage();

    expect(screen.getByText('Tổng hợp Phí gửi xe')).toBeInTheDocument();

    const periodSelect = await screen.findByLabelText('Chọn kỳ thu áp dụng');
    await waitFor(() => expect(periodSelect).toHaveValue('bp-open'));
    expect(screen.getByRole('option', { name: 'Tháng 1 (2027-01)' })).toBeInTheDocument();

    // 2 motorbikes (140.000 đ) + 1 active car (1.200.000 đ) = 3 vehicles / 1.340.000 đ (inactive car excluded)
    expect(await screen.findAllByText('1.340.000 đ')).toHaveLength(2);
    expect(screen.getByText('2 hộ có phương tiện đang gửi')).toBeInTheDocument();

    const tables = screen.getAllByRole('table');
    const summaryTable = tables[0];
    expect(within(summaryTable).getByText('140.000 đ')).toBeInTheDocument();
    expect(within(summaryTable).getAllByText('1.200.000 đ')).toHaveLength(2);
    expect(within(summaryTable).getByText('1.340.000 đ')).toBeInTheDocument();

    const householdTable = tables[1];
    const hh1Link = within(householdTable).getByRole('link', { name: 'HK-601 (601)' });
    expect(hh1Link).toHaveAttribute('href', '/households/hh-1');
    expect(within(householdTable).getByText('1.270.000 đ')).toBeInTheDocument();
    expect(within(householdTable).getByText('70.000 đ')).toBeInTheDocument();

    expect(periodsSpy).toHaveBeenCalledTimes(2);
    expect(vehiclesSpy).toHaveBeenCalledTimes(2);
    expect(vehiclesSpy).toHaveBeenNthCalledWith(1, { page: 1, limit: 100 });
    expect(vehiclesSpy).toHaveBeenNthCalledWith(2, { page: 2, limit: 100 });
  });

  it('disables calculation when selecting a CLOSED period and enables it for OPEN period', async () => {
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue({
      data: VEHICLES_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });

    renderPage();

    const periodSelect = await screen.findByLabelText('Chọn kỳ thu áp dụng');
    await waitFor(() => expect(periodSelect).toHaveValue('bp-open'));

    const calcButton = screen.getByRole('button', { name: /Tính phí gửi xe kỳ thu/i });
    expect(calcButton).toBeEnabled();

    fireEvent.change(periodSelect, { target: { value: 'bp-closed' } });
    expect(
      screen.getByText(/Kỳ thu đã chốt sổ \(CLOSED\), không thể tính lại phí gửi xe cho kỳ này/i)
    ).toBeInTheDocument();
    expect(calcButton).toBeDisabled();

    fireEvent.change(periodSelect, { target: { value: 'bp-open' } });
    expect(calcButton).toBeEnabled();
  });

  it('hides fake 0 đ metrics on initial vehicle error, retries cleanly, and shows real zero when empty', async () => {
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    const vehiclesSpy = vi
      .spyOn(v2Service, 'getVehicles')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Không thể kết nối danh sách xe' } } },
      })
      .mockResolvedValueOnce({
        data: [],
        meta: { total: 0, page: 1, limit: 100, totalPages: 1 },
      });

    renderPage();

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Không thể kết nối danh sách xe')).toBeInTheDocument();
    expect(screen.queryByText('0 đ')).not.toBeInTheDocument();
    expect(
      screen.getByText('Không thể tính dự toán do lỗi tải dữ liệu phương tiện.')
    ).toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByText('Chưa có phương tiện nào đang gửi')).toBeInTheDocument();
    expect(screen.getAllByText('0 đ').length).toBeGreaterThanOrEqual(1);
    expect(vehiclesSpy).toHaveBeenCalledTimes(2);
  });

  it('prevents double-submit on calculate confirmation and displays calculation result summary', async () => {
    const calcDeferred = createDeferred();

    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue({
      data: [...VEHICLES_PAGE_1, VEHICLES_PAGE_2[0]],
      meta: { total: 3, page: 1, limit: 100, totalPages: 1 },
    });
    const calcSpy = vi
      .spyOn(v2Service, 'calculateParkingFees')
      .mockReturnValueOnce(calcDeferred.promise);

    renderPage();

    const calcButton = await screen.findByRole('button', { name: /Tính phí gửi xe kỳ thu/i });
    await waitFor(() => expect(calcButton).toBeEnabled());

    fireEvent.click(calcButton);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Xác nhận tính phí gửi xe')).toBeInTheDocument();
    expect(within(dialog).getByText('1.340.000 đ')).toBeInTheDocument();

    const confirmBtn = within(dialog).getByRole('button', { name: 'Xác nhận tính phí' });
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(calcSpy).toHaveBeenCalledTimes(1);
    expect(calcSpy).toHaveBeenCalledWith('bp-open');
    expect(within(dialog).getByRole('button', { name: 'Đang tính phí...' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Hủy' })).toBeDisabled();

    calcDeferred.resolve({
      data: {
        summary: {
          processedHouseholds: 2,
          affectedInvoices: 2,
          totalMotorbikes: 2,
          totalCars: 1,
          totalParkingAmount: 1340000,
        },
      },
    });

    expect(
      await screen.findByText(
        'Đã tính và gộp phí gửi xe vào 2 hóa đơn cho Kỳ thu 12/2026 (2026-12).'
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const resultSection = screen.getByLabelText('Kết quả tính phí gửi xe');
    expect(within(resultSection).getByText('Kết quả gộp phí gửi xe gần nhất')).toBeInTheDocument();
    expect(within(resultSection).getByText('1.340.000 đ')).toBeInTheDocument();

    // Switching billing period clears previous calculation result banner
    fireEvent.change(screen.getByLabelText('Chọn kỳ thu áp dụng'), {
      target: { value: 'bp-closed' },
    });
    expect(screen.queryByLabelText('Kết quả tính phí gửi xe')).not.toBeInTheDocument();
  });

  it('shows calculation API error inside confirmation dialog and allows retry', async () => {
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue({
      data: VEHICLES_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    const calcSpy = vi
      .spyOn(v2Service, 'calculateParkingFees')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Kỳ thu chưa phát hành hóa đơn' } } },
      })
      .mockResolvedValueOnce({
        data: {
          summary: {
            processedHouseholds: 1,
            affectedInvoices: 1,
            totalMotorbikes: 1,
            totalCars: 1,
            totalParkingAmount: 1270000,
          },
        },
      });

    renderPage();

    const calcButton = await screen.findByRole('button', { name: /Tính phí gửi xe kỳ thu/i });
    await waitFor(() => expect(calcButton).toBeEnabled());
    fireEvent.click(calcButton);

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận tính phí' }));

    const alert = await within(dialog).findByRole('alert');
    expect(within(alert).getByText('Kỳ thu chưa phát hành hóa đơn')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận tính phí' }));

    await waitFor(() => expect(calcSpy).toHaveBeenCalledTimes(2));
    expect(
      await screen.findByText(
        'Đã tính và gộp phí gửi xe vào 1 hóa đơn cho Kỳ thu 12/2026 (2026-12).'
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows billing period load error and recovers via Làm mới', async () => {
    const periodsSpy = vi
      .spyOn(v2Service, 'getBillingPeriods')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Không thể tải kỳ thu từ máy chủ' } } },
      })
      .mockResolvedValueOnce({
        data: BILLING_PERIODS_PAGE_1,
        meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
      });
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue({
      data: VEHICLES_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });

    renderPage();

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Không thể tải kỳ thu từ máy chủ')).toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Chọn kỳ thu áp dụng')).toHaveValue('bp-open')
    );
    expect(periodsSpy).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('filters estimated parking fees by registeredAt, unregisteredAt, and household status across periods', async () => {
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: [
        {
          id: 'bp-nov',
          code: '2026-11',
          name: 'Kỳ thu 11/2026',
          year: 2026,
          month: 11,
          status: 'OPEN',
          dueDate: '2026-11-30T00:00:00.000Z',
        },
        {
          id: 'bp-dec',
          code: '2026-12',
          name: 'Kỳ thu 12/2026',
          year: 2026,
          month: 12,
          status: 'OPEN',
          dueDate: '2026-12-31T00:00:00.000Z',
        },
      ],
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });

    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue({
      data: [
        {
          id: 'veh-dec-car',
          householdId: 'hh-1',
          licensePlate: '29A-123.45',
          vehicleType: 'CAR',
          isActive: true,
          registeredAt: '2026-12-01T00:00:00.000Z',
          unregisteredAt: null,
          household: {
            id: 'hh-1',
            householdCode: 'HK-601',
            status: 'ACTIVE',
            apartment: { code: '601' },
            headResident: { fullName: 'Nguyễn Văn An' },
          },
        },
        {
          id: 'veh-nov-bike',
          householdId: 'hh-2',
          licensePlate: '29B1-333.44',
          vehicleType: 'MOTORBIKE',
          isActive: false,
          registeredAt: '2026-01-15T00:00:00.000Z',
          unregisteredAt: '2026-11-15T00:00:00.000Z',
          household: {
            id: 'hh-2',
            householdCode: 'HK-602',
            status: 'ACTIVE',
            apartment: { code: '602' },
            headResident: { fullName: 'Trần Thị Bình' },
          },
        },
        {
          id: 'veh-moved-out',
          householdId: 'hh-3',
          licensePlate: '29C-999.00',
          vehicleType: 'CAR',
          isActive: true,
          registeredAt: '2026-01-01T00:00:00.000Z',
          unregisteredAt: null,
          household: {
            id: 'hh-3',
            householdCode: 'HK-603',
            status: 'MOVED_OUT',
            apartment: { code: '603' },
            headResident: { fullName: 'Lê Văn Cường' },
          },
        },
      ],
      meta: { total: 3, page: 1, limit: 100, totalPages: 1 },
    });

    renderPage();

    const periodSelect = await screen.findByLabelText('Chọn kỳ thu áp dụng');
    await waitFor(() => expect(periodSelect).toHaveValue('bp-nov'));

    // In 11/2026: only veh-nov-bike (unregistered mid-Nov) is billable -> 70.000 đ
    const calcBtn = screen.getByRole('button', { name: /Tính phí gửi xe kỳ thu/i });
    await waitFor(() => expect(calcBtn).toBeEnabled());
    expect((await screen.findAllByText('70.000 đ')).length).toBeGreaterThanOrEqual(2);
    fireEvent.click(calcBtn);
    const novDialog = screen.getByRole('dialog');
    expect(within(novDialog).getByText('70.000 đ')).toBeInTheDocument();
    expect(within(novDialog).queryByText('1.200.000 đ')).not.toBeInTheDocument();
    fireEvent.click(within(novDialog).getByRole('button', { name: 'Hủy' }));

    // Switch to 12/2026: only veh-dec-car is billable -> 1.200.000 đ
    fireEvent.change(periodSelect, { target: { value: 'bp-dec' } });
    expect((await screen.findAllByText('1.200.000 đ')).length).toBeGreaterThanOrEqual(2);
    fireEvent.click(calcBtn);
    const decDialog = screen.getByRole('dialog');
    expect(within(decDialog).getByText('1.200.000 đ')).toBeInTheDocument();
    expect(within(decDialog).queryByText('70.000 đ')).not.toBeInTheDocument();
  });

  it('hides estimated total in confirmation dialog when billing period lacks year/month metadata', async () => {
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: [
        {
          id: 'bp-unknown',
          code: 'CUSTOM',
          name: 'Kỳ đặc biệt',
          status: 'OPEN',
          dueDate: '2026-12-31T00:00:00.000Z',
        },
      ],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue({
      data: VEHICLES_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });

    renderPage();

    const calcBtn = await screen.findByRole('button', { name: /Tính phí gửi xe kỳ thu/i });
    await waitFor(() => expect(calcBtn).toBeEnabled());
    expect(
      await screen.findByText('Chưa đủ thông tin tháng/năm của kỳ thu để tính dự toán.')
    ).toBeInTheDocument();

    fireEvent.click(calcBtn);
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(/Chưa đủ thông tin tháng\/năm của kỳ thu nên tạm ẩn tổng phí dự kiến/i)
    ).toBeInTheDocument();
    expect(within(dialog).queryByText('Tổng phí dự kiến:')).not.toBeInTheDocument();
  });

  it('uses active PARKING unit prices from /fee-types and matches calculated total after rate change', async () => {
    vi.spyOn(v2Service, 'getFeeTypes').mockResolvedValue({
      data: [
        {
          id: 'ft-parking-motorbike',
          code: 'PARKING_MOTORBIKE',
          name: 'Phí gửi xe máy',
          category: 'PARKING',
          unitPrice: 70000,
          isActive: true,
        },
        {
          id: 'ft-parking-car',
          code: 'PARKING_CAR',
          name: 'Phí gửi ô tô',
          category: 'PARKING',
          unitPrice: 1350000,
          isActive: true,
        },
      ],
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: [
        {
          id: 'bp-dec',
          code: '2026-12',
          name: 'Kỳ thu 12/2026',
          year: 2026,
          month: 12,
          status: 'OPEN',
          dueDate: '2026-12-31T00:00:00.000Z',
        },
      ],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue({
      data: [
        {
          id: 'veh-car-1',
          householdId: 'hh-1',
          licensePlate: '29A-123.45',
          vehicleType: 'CAR',
          isActive: true,
          registeredAt: '2026-01-10T00:00:00.000Z',
          unregisteredAt: null,
          household: {
            id: 'hh-1',
            householdCode: 'HK-601',
            status: 'ACTIVE',
            apartment: { code: '601' },
            headResident: { fullName: 'Nguyễn Văn An' },
          },
        },
      ],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'calculateParkingFees').mockResolvedValueOnce({
      data: {
        summary: {
          processedHouseholds: 1,
          affectedInvoices: 1,
          totalMotorbikes: 0,
          totalCars: 1,
          totalParkingAmount: 1350000,
        },
      },
    });

    renderPage();

    expect((await screen.findAllByText('1.350.000 đ')).length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText('1.200.000 đ')).not.toBeInTheDocument();

    const calcBtn = screen.getByRole('button', { name: /Tính phí gửi xe kỳ thu/i });
    await waitFor(() => expect(calcBtn).toBeEnabled());
    fireEvent.click(calcBtn);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('1.350.000 đ')).toBeInTheDocument();
    expect(within(dialog).getByText(/1\.350\.000 đ\/tháng/i)).toBeInTheDocument();
    expect(within(dialog).queryByText(/1\.200\.000 đ/)).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận tính phí' }));
    const resultSection = await screen.findByLabelText('Kết quả tính phí gửi xe');
    expect(within(resultSection).getByText('1.350.000 đ')).toBeInTheDocument();
  });

  it('hides default price estimates when /fee-types fails and recovers on retry', async () => {
    const feeTypesSpy = vi
      .spyOn(v2Service, 'getFeeTypes')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Không thể tải cấu hình đơn giá gửi xe' } } },
      })
      .mockResolvedValueOnce(DEFAULT_PARKING_FEE_TYPES);
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue({
      data: [VEHICLES_PAGE_1[0]],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });

    renderPage();

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Không thể tải cấu hình đơn giá gửi xe')).toBeInTheDocument();
    expect(
      screen.getByText('Chưa có dự toán do chưa tải được đơn giá phí gửi xe đang hoạt động.')
    ).toBeInTheDocument();
    expect(screen.queryByText('1.200.000 đ')).not.toBeInTheDocument();

    const calcBtn = screen.getByRole('button', { name: /Tính phí gửi xe kỳ thu/i });
    await waitFor(() => expect(calcBtn).toBeEnabled());
    fireEvent.click(calcBtn);
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(
        /Chưa có đủ đơn giá phí gửi xe đang hoạt động nên tạm ẩn tổng phí dự kiến/i
      )
    ).toBeInTheDocument();
    expect(within(dialog).queryByText(/70\.000 đ/)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/1\.200\.000 đ/)).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));

    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    expect((await screen.findAllByText('1.200.000 đ')).length).toBeGreaterThanOrEqual(2);
    expect(feeTypesSpy).toHaveBeenCalledTimes(2);
  });
});

describe('App route permissions for /parking-fees', () => {
  const renderAppAtParkingFees = (user) => {
    vi.spyOn(AuthContext, 'AuthProvider').mockImplementation(({ children }) => children);
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user,
      sessionStatus: 'authenticated',
      login: vi.fn(),
      logout: vi.fn(),
      retrySession: vi.fn(),
    });
    window.history.pushState({}, '', '/parking-fees');
    return render(<App />);
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
    vi.spyOn(v2Service, 'getFeeTypes').mockResolvedValue(DEFAULT_PARKING_FEE_TYPES);
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue({
      data: VEHICLES_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(statsService, 'getDashboardStats').mockResolvedValue({ data: {} });
    vi.spyOn(statsService, 'getStatsByPeriod').mockResolvedValue({ data: [] });
    vi.spyOn(statsService, 'getVoluntaryStats').mockResolvedValue({ data: {} });
  });

  it('allows ADMIN and ACCOUNTANT on /parking-fees and redirects STAFF away', async () => {
    try {
      const { unmount: unmountAdmin } = renderAppAtParkingFees({
        fullName: 'Admin A',
        role: 'ADMIN',
      });
      expect(await screen.findByText('Tổng hợp Phí gửi xe')).toBeInTheDocument();
      unmountAdmin();

      const { unmount: unmountAccountant } = renderAppAtParkingFees({
        fullName: 'Kế toán B',
        role: 'ACCOUNTANT',
      });
      expect(await screen.findByText('Tổng hợp Phí gửi xe')).toBeInTheDocument();
      unmountAccountant();

      renderAppAtParkingFees({ fullName: 'Cán bộ C', role: 'STAFF' });
      expect(await screen.findByText('Tổng quan hệ thống BlueMoon')).toBeInTheDocument();
      expect(screen.queryByText('Tổng hợp Phí gửi xe')).not.toBeInTheDocument();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });
});
