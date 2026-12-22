import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import * as AuthContext from '../../context/AuthContext';
import { VehicleManagementPage } from '../../pages/VehicleManagementPage';
import { VehicleFormModal } from '../../components/v2/VehicleFormModal';
import { residentService } from '../../services/residentService';
import { v2Service } from '../../services/v2Service';

const ACTIVE_CAR = {
  id: 'veh-1',
  householdId: 'hh-1',
  licensePlate: '29A-123.45',
  vehicleType: 'CAR',
  isActive: true,
  registeredAt: '2026-01-10T00:00:00.000Z',
  unregisteredAt: null,
  household: {
    id: 'hh-1',
    householdCode: 'HK-601',
    apartment: { id: 'apt-601', code: '601' },
    headResident: { fullName: 'Nguyễn Văn An' },
  },
};

const ACTIVE_MOTORBIKE = {
  id: 'veh-2',
  householdId: 'hh-2',
  licensePlate: '29B1-555.66',
  vehicleType: 'MOTORBIKE',
  isActive: true,
  registeredAt: '2026-03-05T00:00:00.000Z',
  unregisteredAt: null,
  household: {
    id: 'hh-2',
    householdCode: 'HK-1202',
    apartment: { id: 'apt-1202', code: '1202' },
    headResident: { fullName: 'Trần Thị Bình' },
  },
};

const INACTIVE_MOTORBIKE = {
  id: 'veh-3',
  householdId: 'hh-1',
  licensePlate: '29C1-777.88',
  vehicleType: 'MOTORBIKE',
  isActive: false,
  registeredAt: '2025-05-01T00:00:00.000Z',
  unregisteredAt: '2026-11-20T00:00:00.000Z',
  household: {
    id: 'hh-1',
    householdCode: 'HK-601',
    apartment: { id: 'apt-601', code: '601' },
    headResident: { fullName: 'Nguyễn Văn An' },
  },
};

const VEHICLE_LIST_RESPONSE = {
  data: [ACTIVE_CAR, ACTIVE_MOTORBIKE, INACTIVE_MOTORBIKE],
  meta: { total: 3, page: 1, limit: 20, totalPages: 1 },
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
      <VehicleManagementPage />
    </MemoryRouter>
  );
}

const HOUSEHOLDS_FIXTURE = [
  {
    id: 'hh-1',
    householdCode: 'HK-601',
    apartment: { id: 'apt-601', code: '601' },
    headResident: { fullName: 'Nguyễn Văn An' },
  },
  {
    id: 'hh-2',
    householdCode: 'HK-1202',
    apartment: { id: 'apt-1202', code: '1202' },
    headResident: { fullName: 'Trần Thị Bình' },
  },
];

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

describe('VehicleManagementPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Cán bộ A', role: 'STAFF' },
    });
    vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: HOUSEHOLDS_FIXTURE,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'getFeeTypes').mockResolvedValue(DEFAULT_PARKING_FEE_TYPES);
  });

  it('renders vehicle list with type badges, rates, household links, and inactive state', async () => {
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue(VEHICLE_LIST_RESPONSE);

    renderPage();

    expect(screen.getByText('Quản lý Phương tiện gửi xe')).toBeInTheDocument();
    expect(screen.getByText('Đang tải danh sách phương tiện...')).toBeInTheDocument();

    expect(await screen.findByText('29A-123.45')).toBeInTheDocument();
    expect(screen.getByText('29B1-555.66')).toBeInTheDocument();
    expect(screen.getByText('29C1-777.88')).toBeInTheDocument();

    expect(
      screen.getByText('Danh sách xe máy, ô tô đăng ký gửi theo hộ (3 phương tiện)')
    ).toBeInTheDocument();

    const table = screen.getByRole('table');
    expect(within(table).getByText('1.200.000 đ')).toBeInTheDocument();
    expect(within(table).getAllByText('70.000 đ')).toHaveLength(2);
    expect(within(table).getAllByText('Đang gửi')).toHaveLength(2);
    expect(within(table).getAllByText('Đã ngừng gửi').length).toBeGreaterThanOrEqual(2);

    const householdLinks = within(table).getAllByRole('link', { name: 'HK-601 (601)' });
    expect(householdLinks[0]).toHaveAttribute('href', '/households/hh-1');
    expect(screen.getByLabelText('Sửa xe 29A-123.45')).toBeInTheDocument();
    expect(screen.getByLabelText('Ngừng gửi xe 29A-123.45')).toBeInTheDocument();
    expect(screen.queryByLabelText('Sửa xe 29C1-777.88')).not.toBeInTheDocument();
  });

  it('applies licensePlate, vehicleType, and isActive filters, paginates, and resets', async () => {
    const getVehiclesSpy = vi.spyOn(v2Service, 'getVehicles').mockImplementation((params) => {
      if (
        params.licensePlate === '29A' &&
        params.vehicleType === 'CAR' &&
        params.isActive === 'true'
      ) {
        return Promise.resolve({
          data: [ACTIVE_CAR],
          meta: { total: 25, page: params.page, limit: 20, totalPages: 2 },
        });
      }
      return Promise.resolve(VEHICLE_LIST_RESPONSE);
    });

    renderPage();
    expect(await screen.findByText('29A-123.45')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Tìm biển số xe'), { target: { value: '29A' } });
    fireEvent.change(screen.getByLabelText('Lọc theo loại xe'), { target: { value: 'CAR' } });
    fireEvent.change(screen.getByLabelText('Lọc theo trạng thái gửi xe'), {
      target: { value: 'true' },
    });

    await waitFor(() =>
      expect(getVehiclesSpy).toHaveBeenLastCalledWith({
        licensePlate: '29A',
        vehicleType: 'CAR',
        isActive: 'true',
        page: 1,
        limit: 20,
      })
    );

    expect(await screen.findByText('Trang 1 / 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sau' }));

    await waitFor(() =>
      expect(getVehiclesSpy).toHaveBeenLastCalledWith({
        licensePlate: '29A',
        vehicleType: 'CAR',
        isActive: 'true',
        page: 2,
        limit: 20,
      })
    );
    expect(await screen.findByText('Trang 2 / 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Đặt lại/i }));

    await waitFor(() =>
      expect(getVehiclesSpy).toHaveBeenLastCalledWith({
        licensePlate: '',
        vehicleType: '',
        isActive: '',
        page: 1,
        limit: 20,
      })
    );
    expect(await screen.findByText('29B1-555.66')).toBeInTheDocument();
  });

  it('ignores stale out-of-order search responses when filters change rapidly', async () => {
    const firstDeferred = createDeferred();
    const secondDeferred = createDeferred();

    vi.spyOn(v2Service, 'getVehicles').mockImplementation(({ licensePlate }) => {
      if (licensePlate === '29A') return firstDeferred.promise;
      if (licensePlate === '29B') return secondDeferred.promise;
      return Promise.resolve(VEHICLE_LIST_RESPONSE);
    });

    renderPage();
    expect(await screen.findByText('29A-123.45')).toBeInTheDocument();

    const plateInput = screen.getByLabelText('Tìm biển số xe');
    fireEvent.change(plateInput, { target: { value: '29A' } });
    fireEvent.change(plateInput, { target: { value: '29B' } });

    secondDeferred.resolve({
      data: [ACTIVE_MOTORBIKE],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    await waitFor(() => {
      expect(screen.getByText('29B1-555.66')).toBeInTheDocument();
      expect(screen.queryByText('29A-123.45')).not.toBeInTheDocument();
    });

    firstDeferred.resolve({
      data: [ACTIVE_CAR],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    await waitFor(() => {
      expect(screen.getByText('29B1-555.66')).toBeInTheDocument();
      expect(screen.queryByText('29A-123.45')).not.toBeInTheDocument();
    });
  });

  it('separates initial error state with retry from empty state', async () => {
    const getVehiclesSpy = vi
      .spyOn(v2Service, 'getVehicles')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi kết nối dịch vụ gửi xe' } } },
      })
      .mockResolvedValueOnce({
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
      });

    renderPage();

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi kết nối dịch vụ gửi xe')).toBeInTheDocument();
    expect(
      screen.getByText('Không thể hiển thị dữ liệu phương tiện do lỗi kết nối.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Chưa có phương tiện nào được đăng ký')).not.toBeInTheDocument();
    expect(screen.queryByText(/0 phương tiện/)).not.toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByText('Chưa có phương tiện nào được đăng ký')).toBeInTheDocument();
    expect(
      screen.getByText('Danh sách xe máy, ô tô đăng ký gửi theo hộ (0 phương tiện)')
    ).toBeInTheDocument();
    expect(getVehiclesSpy).toHaveBeenCalledTimes(2);
  });

  it('enforces ACCOUNTANT read-only mode without registration, edit, or unregister actions', async () => {
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Kế toán B', role: 'ACCOUNTANT' },
    });
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue(VEHICLE_LIST_RESPONSE);

    renderPage();

    expect(await screen.findByText('29A-123.45')).toBeInTheDocument();
    expect(screen.getByText('Chế độ chỉ xem')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đăng ký xe/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Thao tác')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Sửa xe 29A-123.45')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Ngừng gửi xe 29A-123.45')).not.toBeInTheDocument();
  });

  it('loads all active households across pages, validates plate, and registers vehicle with VN date', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      now: new Date('2026-12-21T17:30:00.000Z'), // 00:30 VN on 2026-12-22
    });

    try {
      vi.spyOn(v2Service, 'getVehicles').mockResolvedValue(VEHICLE_LIST_RESPONSE);
      const getHouseholdsSpy = vi
        .spyOn(residentService, 'getHouseholds')
        .mockImplementation((params) => {
          if (params.status === 'ACTIVE' && params.page === 1) {
            return Promise.resolve({
              data: [HOUSEHOLDS_FIXTURE[0]],
              meta: { total: 2, page: 1, limit: 100, totalPages: 2 },
            });
          }
          if (params.status === 'ACTIVE' && params.page === 2) {
            return Promise.resolve({
              data: [HOUSEHOLDS_FIXTURE[1]],
              meta: { total: 2, page: 2, limit: 100, totalPages: 2 },
            });
          }
          return Promise.resolve({
            data: HOUSEHOLDS_FIXTURE,
            meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
          });
        });
      const createSpy = vi.spyOn(v2Service, 'createVehicle').mockResolvedValue({
        data: { id: 'veh-new' },
      });

      renderPage();
      expect(await screen.findByText('29A-123.45')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Đăng ký xe/i }));

      const dialog = await screen.findByRole('dialog');
      expect(
        await within(dialog).findByRole('option', { name: 'HK-1202 (1202) - Trần Thị Bình' })
      ).toBeInTheDocument();
      const activeCalls = getHouseholdsSpy.mock.calls.filter(([p]) => p.status === 'ACTIVE');
      expect(activeCalls).toHaveLength(2);
      expect(activeCalls[0][0]).toEqual({ status: 'ACTIVE', page: 1, limit: 100 });
      expect(activeCalls[1][0]).toEqual({ status: 'ACTIVE', page: 2, limit: 100 });

      const registeredAtInput = within(dialog).getByLabelText('Ngày đăng ký');
      expect(registeredAtInput).toHaveValue('2026-12-22');

      fireEvent.change(within(dialog).getByLabelText('Biển số xe'), {
        target: { value: '29A@#' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Đăng ký phương tiện' }));
      expect(
        within(dialog).getByText(
          'Biển số xe chỉ gồm chữ cái, chữ số, dấu gạch ngang (-) và dấu chấm (.).'
        )
      ).toBeInTheDocument();
      expect(createSpy).not.toHaveBeenCalled();

      fireEvent.change(within(dialog).getByLabelText('Hộ khẩu đăng ký'), {
        target: { value: 'hh-2' },
      });
      fireEvent.change(within(dialog).getByLabelText('Biển số xe'), {
        target: { value: ' 29a 999.88 ' },
      });
      fireEvent.change(within(dialog).getByLabelText('Loại phương tiện'), {
        target: { value: 'CAR' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Đăng ký phương tiện' }));

      await waitFor(() =>
        expect(createSpy).toHaveBeenCalledWith({
          householdId: 'hh-2',
          licensePlate: '29A999.88',
          vehicleType: 'CAR',
          registeredAt: '2026-12-22',
        })
      );

      expect(await screen.findByText('Đã đăng ký phương tiện gửi xe mới.')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('updates vehicle details via edit modal and keeps modal open on API error', async () => {
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue(VEHICLE_LIST_RESPONSE);
    const updateSpy = vi
      .spyOn(v2Service, 'updateVehicle')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Biển số xe đã tồn tại trong hệ thống' } } },
      })
      .mockResolvedValueOnce({
        data: { ...ACTIVE_CAR, licensePlate: '29A-888.99' },
      });

    renderPage();
    fireEvent.click(await screen.findByLabelText('Sửa xe 29A-123.45'));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Cập nhật thông tin phương tiện')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Biển số xe')).toHaveValue('29A-123.45');
    expect(within(dialog).getByLabelText('Loại phương tiện')).toHaveValue('CAR');
    expect(within(dialog).getByLabelText('Ngày đăng ký')).toHaveValue('2026-01-10');

    fireEvent.change(within(dialog).getByLabelText('Biển số xe'), {
      target: { value: '29a-888.99' },
    });
    fireEvent.change(within(dialog).getByLabelText('Loại phương tiện'), {
      target: { value: 'MOTORBIKE' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));

    expect(
      await within(dialog).findByText('Biển số xe đã tồn tại trong hệ thống')
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() =>
      expect(updateSpy).toHaveBeenLastCalledWith('veh-1', {
        licensePlate: '29A-888.99',
        vehicleType: 'MOTORBIKE',
        registeredAt: '2026-01-10',
      })
    );
    expect(await screen.findByText('Đã cập nhật thông tin phương tiện.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('soft-unregisters active vehicle via confirmation modal', async () => {
    const getVehiclesSpy = vi
      .spyOn(v2Service, 'getVehicles')
      .mockResolvedValue(VEHICLE_LIST_RESPONSE);
    const unregisterSpy = vi.spyOn(v2Service, 'unregisterVehicle').mockResolvedValue({
      data: { ...ACTIVE_CAR, isActive: false },
    });

    renderPage();
    fireEvent.click(await screen.findByLabelText('Ngừng gửi xe 29A-123.45'));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Xác nhận ngừng gửi xe')).toBeInTheDocument();
    expect(within(dialog).getByText(/soft-unregister/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận ngừng gửi' }));

    await waitFor(() => expect(unregisterSpy).toHaveBeenCalledWith('veh-1'));
    expect(await screen.findByText('Đã ghi nhận ngừng gửi phương tiện.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getVehiclesSpy).toHaveBeenCalledTimes(2);
  });

  it('hides stale vehicle rows and actions when changing filter fails, then recovers on retry', async () => {
    const getVehiclesSpy = vi
      .spyOn(v2Service, 'getVehicles')
      .mockResolvedValueOnce({
        data: [ACTIVE_CAR],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      })
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi tải danh sách xe đã ngừng gửi' } } },
      })
      .mockResolvedValueOnce({
        data: [INACTIVE_MOTORBIKE],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });

    renderPage();
    expect(await screen.findByText('29A-123.45')).toBeInTheDocument();
    expect(screen.getByLabelText('Sửa xe 29A-123.45')).toBeInTheDocument();
    expect(screen.getByLabelText('Ngừng gửi xe 29A-123.45')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Lọc theo trạng thái gửi xe'), {
      target: { value: 'false' },
    });

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi tải danh sách xe đã ngừng gửi')).toBeInTheDocument();
    expect(screen.queryByText('29A-123.45')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Sửa xe 29A-123.45')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Ngừng gửi xe 29A-123.45')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('29C1-777.88')).toBeInTheDocument();
    expect(getVehiclesSpy).toHaveBeenCalledTimes(3);
  });

  it('disables cancel/close while submitting and ignores stale save response after switching vehicles', async () => {
    const updateADeferred = createDeferred();
    const updateSpy = vi
      .spyOn(v2Service, 'updateVehicle')
      .mockImplementationOnce(() => updateADeferred.promise);
    const onClose = vi.fn();
    const onSuccess = vi.fn();

    const { rerender } = render(
      <VehicleFormModal
        isOpen
        mode="edit"
        vehicle={ACTIVE_CAR}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    );

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(1));
    expect(within(dialog).getByRole('button', { name: 'Hủy' })).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Đóng hộp thoại phương tiện' })
    ).toBeDisabled();

    // Simulate switching to vehicle B while vehicle A's update Promise is still pending
    rerender(
      <VehicleFormModal
        isOpen
        mode="edit"
        vehicle={ACTIVE_MOTORBIKE}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    );

    const plateInput = within(screen.getByRole('dialog')).getByLabelText('Biển số xe');
    expect(plateInput).toHaveValue('29B1-555.66');
    fireEvent.change(plateInput, { target: { value: '29B1-888.99' } });

    updateADeferred.resolve({ data: ACTIVE_CAR });

    await waitFor(() => {
      expect(onClose).not.toHaveBeenCalled();
      expect(onSuccess).not.toHaveBeenCalled();
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(within(screen.getByRole('dialog')).getByLabelText('Biển số xe')).toHaveValue(
      '29B1-888.99'
    );
  });

  it('filters vehicles by householdId, resets to page 1 on change, and clears on reset', async () => {
    const HH1_CAR = {
      ...ACTIVE_CAR,
      id: 'veh-hh1-car',
      householdId: 'hh-1',
      licensePlate: '29A-111.11',
    };
    const HH2_CAR = {
      ...ACTIVE_CAR,
      id: 'veh-hh2-car',
      householdId: 'hh-2',
      licensePlate: '29A-222.22',
      household: {
        id: 'hh-2',
        householdCode: 'HK-1202',
        apartment: { id: 'apt-1202', code: '1202' },
        headResident: { fullName: 'Trần Thị Bình' },
      },
    };

    const getVehiclesSpy = vi.spyOn(v2Service, 'getVehicles').mockImplementation((params) => {
      if (params.householdId === 'hh-1') {
        return Promise.resolve({
          data: [HH1_CAR],
          meta: { total: 1, page: params.page, limit: 20, totalPages: 1 },
        });
      }
      if (params.householdId === 'hh-2') {
        return Promise.resolve({
          data: [HH2_CAR],
          meta: { total: 1, page: params.page, limit: 20, totalPages: 1 },
        });
      }
      return Promise.resolve({
        data: [HH1_CAR, HH2_CAR],
        meta: { total: 25, page: params.page, limit: 20, totalPages: 2 },
      });
    });

    renderPage();
    expect(await screen.findByText('29A-111.11')).toBeInTheDocument();
    expect(screen.getByText('29A-222.22')).toBeInTheDocument();

    // Move to page 2 first so we can verify changing household resets to page 1
    fireEvent.click(screen.getByRole('button', { name: 'Sau' }));
    expect(await screen.findByText('Trang 2 / 2')).toBeInTheDocument();

    const householdSelect = screen.getByLabelText('Lọc theo hộ khẩu');
    expect(
      await within(householdSelect).findByRole('option', {
        name: 'HK-601 (601) - Nguyễn Văn An',
      })
    ).toBeInTheDocument();

    fireEvent.change(householdSelect, { target: { value: 'hh-1' } });
    await waitFor(() =>
      expect(getVehiclesSpy).toHaveBeenLastCalledWith({
        licensePlate: '',
        vehicleType: '',
        isActive: '',
        householdId: 'hh-1',
        page: 1,
        limit: 20,
      })
    );
    expect(await screen.findByText('29A-111.11')).toBeInTheDocument();
    expect(screen.queryByText('29A-222.22')).not.toBeInTheDocument();
    expect(screen.getByText('Trang 1 / 1')).toBeInTheDocument();

    fireEvent.change(householdSelect, { target: { value: 'hh-2' } });
    await waitFor(() =>
      expect(getVehiclesSpy).toHaveBeenLastCalledWith({
        licensePlate: '',
        vehicleType: '',
        isActive: '',
        householdId: 'hh-2',
        page: 1,
        limit: 20,
      })
    );
    expect(await screen.findByText('29A-222.22')).toBeInTheDocument();
    expect(screen.queryByText('29A-111.11')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Đặt lại/i }));
    expect(householdSelect).toHaveValue('');
    await waitFor(() =>
      expect(getVehiclesSpy).toHaveBeenLastCalledWith({
        licensePlate: '',
        vehicleType: '',
        isActive: '',
        page: 1,
        limit: 20,
      })
    );
    expect(await screen.findByText('29A-111.11')).toBeInTheDocument();
    expect(screen.getByText('29A-222.22')).toBeInTheDocument();
  });

  it('displays updated PARKING_CAR unit price (1.350.000 đ) consistently in banner, table, and modal', async () => {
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
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue({
      data: [ACTIVE_CAR, ACTIVE_MOTORBIKE],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    renderPage();
    expect(await screen.findByText('29A-123.45')).toBeInTheDocument();
    expect(await screen.findByText('Ô tô 1.350.000 đ/tháng')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('1.350.000 đ')).toBeInTheDocument();
    expect(screen.queryByText(/1\.200\.000 đ/)).not.toBeInTheDocument();

    // Create modal uses dynamic rate
    fireEvent.click(screen.getByRole('button', { name: /Đăng ký xe/i }));
    const createDialog = await screen.findByRole('dialog');
    expect(
      within(createDialog).getByRole('option', { name: 'Ô tô (1.350.000 đ/tháng)' })
    ).toBeInTheDocument();
    fireEvent.click(within(createDialog).getByRole('button', { name: 'Hủy' }));

    // Edit modal uses dynamic rate
    fireEvent.click(screen.getByLabelText('Sửa xe 29A-123.45'));
    const editDialog = await screen.findByRole('dialog');
    expect(
      within(editDialog).getByRole('option', { name: 'Ô tô (1.350.000 đ/tháng)' })
    ).toBeInTheDocument();
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Hủy' }));

    // Unregister modal uses dynamic rate
    fireEvent.click(screen.getByLabelText('Ngừng gửi xe 29A-123.45'));
    const unregisterDialog = await screen.findByRole('dialog');
    expect(within(unregisterDialog).getByText('Loại xe: Ô tô (1.350.000 đ/tháng)')).toBeInTheDocument();
  });

  it('hides hardcoded unit prices when /fee-types fails and recovers on retry', async () => {
    const feeTypesSpy = vi
      .spyOn(v2Service, 'getFeeTypes')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi tải đơn giá' } } },
      })
      .mockResolvedValueOnce(DEFAULT_PARKING_FEE_TYPES);
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue({
      data: [ACTIVE_CAR],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    renderPage();
    expect(await screen.findByText('29A-123.45')).toBeInTheDocument();
    const reloadRatesBtn = await screen.findByRole('button', { name: 'Tải lại đơn giá' });
    expect(screen.queryByText(/70\.000 đ/)).not.toBeInTheDocument();
    expect(screen.queryByText(/1\.200\.000 đ/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Sửa xe 29A-123.45'));
    const editDialog = await screen.findByRole('dialog');
    expect(within(editDialog).getByRole('option', { name: 'Ô tô' })).toBeInTheDocument();
    expect(within(editDialog).getByRole('option', { name: 'Xe máy' })).toBeInTheDocument();
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Hủy' }));

    fireEvent.click(reloadRatesBtn);
    expect(await screen.findByText('Ô tô 1.200.000 đ/tháng')).toBeInTheDocument();
    expect(feeTypesSpy).toHaveBeenCalledTimes(2);
  });

  it('shows household filter error, retries via Thử lại and Làm mới, then filters by householdId', async () => {
    const getHouseholdsSpy = vi
      .spyOn(residentService, 'getHouseholds')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Không thể tải hộ khẩu bộ lọc' } } },
      })
      .mockResolvedValue({
        data: HOUSEHOLDS_FIXTURE,
        meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
      });
    const getVehiclesSpy = vi.spyOn(v2Service, 'getVehicles').mockImplementation((params) => {
      if (params.householdId === 'hh-1') {
        return Promise.resolve({
          data: [ACTIVE_CAR],
          meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
        });
      }
      return Promise.resolve({
        data: [ACTIVE_CAR, ACTIVE_MOTORBIKE],
        meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
      });
    });

    renderPage();
    expect(await screen.findByText('29A-123.45')).toBeInTheDocument();

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Không thể tải hộ khẩu bộ lọc')).toBeInTheDocument();
    expect(screen.getByLabelText('Lọc theo hộ khẩu')).toHaveValue('');

    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    const householdSelect = screen.getByLabelText('Lọc theo hộ khẩu');
    expect(
      await within(householdSelect).findByRole('option', {
        name: 'HK-601 (601) - Nguyễn Văn An',
      })
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(getHouseholdsSpy).toHaveBeenCalledTimes(2);

    fireEvent.change(householdSelect, { target: { value: 'hh-1' } });
    await waitFor(() =>
      expect(getVehiclesSpy).toHaveBeenLastCalledWith({
        licensePlate: '',
        vehicleType: '',
        isActive: '',
        householdId: 'hh-1',
        page: 1,
        limit: 20,
      })
    );
    expect(screen.queryByText('29B1-555.66')).not.toBeInTheDocument();

    // Clicking Làm mới also refreshes /households
    fireEvent.click(screen.getByRole('button', { name: /Làm mới/i }));
    await waitFor(() => expect(getHouseholdsSpy).toHaveBeenCalledTimes(3));
  });

  it('keeps selected household option visible when refreshing /households fails after selection', async () => {
    const getHouseholdsSpy = vi
      .spyOn(residentService, 'getHouseholds')
      .mockResolvedValueOnce({
        data: HOUSEHOLDS_FIXTURE,
        meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
      })
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi làm mới danh sách hộ khẩu' } } },
      })
      .mockResolvedValueOnce({
        data: HOUSEHOLDS_FIXTURE,
        meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
      });

    const getVehiclesSpy = vi.spyOn(v2Service, 'getVehicles').mockImplementation((params) => {
      if (params.householdId === 'hh-1') {
        return Promise.resolve({
          data: [ACTIVE_CAR],
          meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
        });
      }
      return Promise.resolve({
        data: [ACTIVE_CAR, ACTIVE_MOTORBIKE],
        meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
      });
    });

    renderPage();
    const householdSelect = screen.getByLabelText('Lọc theo hộ khẩu');
    expect(
      await within(householdSelect).findByRole('option', {
        name: 'HK-601 (601) - Nguyễn Văn An',
      })
    ).toBeInTheDocument();

    fireEvent.change(householdSelect, { target: { value: 'hh-1' } });
    await waitFor(() =>
      expect(getVehiclesSpy).toHaveBeenLastCalledWith({
        licensePlate: '',
        vehicleType: '',
        isActive: '',
        householdId: 'hh-1',
        page: 1,
        limit: 20,
      })
    );

    // Refresh fails only for /households -> keep loaded options & selected householdId aligned
    fireEvent.click(screen.getByRole('button', { name: /Làm mới/i }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi làm mới danh sách hộ khẩu')).toBeInTheDocument();
    expect(householdSelect).toHaveValue('hh-1');
    expect(
      within(householdSelect).getByRole('option', { name: 'HK-601 (601) - Nguyễn Văn An' })
    ).toBeInTheDocument();

    // Changing another filter still matches the displayed selected household
    fireEvent.change(screen.getByLabelText('Lọc theo loại xe'), { target: { value: 'CAR' } });
    await waitFor(() =>
      expect(getVehiclesSpy).toHaveBeenLastCalledWith({
        licensePlate: '',
        vehicleType: 'CAR',
        isActive: '',
        householdId: 'hh-1',
        page: 1,
        limit: 20,
      })
    );
    expect(householdSelect).toHaveValue('hh-1');

    // Retry clears alert and keeps selection
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(getHouseholdsSpy).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(householdSelect).toHaveValue('hh-1');
  });
});

describe('App route permissions for /vehicles', () => {
  const renderAppAtVehicles = (user) => {
    vi.spyOn(AuthContext, 'AuthProvider').mockImplementation(({ children }) => children);
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user,
      sessionStatus: 'authenticated',
      login: vi.fn(),
      logout: vi.fn(),
      retrySession: vi.fn(),
    });
    window.history.pushState({}, '', '/vehicles');
    return render(<App />);
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
    vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: HOUSEHOLDS_FIXTURE,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(v2Service, 'getFeeTypes').mockResolvedValue(DEFAULT_PARKING_FEE_TYPES);
  });

  it('allows STAFF and ACCOUNTANT to access /vehicles via App router', async () => {
    vi.spyOn(v2Service, 'getVehicles').mockResolvedValue(VEHICLE_LIST_RESPONSE);

    try {
      const { unmount } = renderAppAtVehicles({ fullName: 'Cán bộ A', role: 'STAFF' });
      expect(await screen.findByText('Quản lý Phương tiện gửi xe')).toBeInTheDocument();
      expect(await screen.findByText('29A-123.45')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Đăng ký xe/i })).toBeInTheDocument();
      unmount();

      renderAppAtVehicles({ fullName: 'Kế toán B', role: 'ACCOUNTANT' });
      expect(await screen.findByText('Quản lý Phương tiện gửi xe')).toBeInTheDocument();
      expect(await screen.findByText('Chế độ chỉ xem')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Đăng ký xe/i })).not.toBeInTheDocument();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });
});
