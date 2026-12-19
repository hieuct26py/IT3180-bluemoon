import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TemporaryResidencePage } from '../../pages/TemporaryResidencePage';
import { App } from '../../App';
import * as AuthContext from '../../context/AuthContext';
import { residentService } from '../../services/residentService';

const ACTIVE_RECORD = {
  id: 'tr-1',
  type: 'TEMPORARY_RESIDENCE',
  startDate: '2026-10-01',
  endDate: '2027-03-31',
  address: 'Số 10 Nguyễn Trãi, Hà Nội',
  reason: 'Ở cùng gia đình anh trai',
  status: 'ACTIVE',
  resident: {
    id: 'res-4',
    fullName: 'Nguyễn Văn Bảo',
    cccd: '001090000004',
    householdCode: 'HK-601',
    apartmentCode: '601',
  },
};

const EXPIRED_RECORD = {
  id: 'tr-2',
  type: 'TEMPORARY_ABSENCE',
  startDate: '2026-05-01',
  endDate: '2026-06-30',
  address: 'Đà Nẵng',
  reason: 'Du lịch dài ngày',
  status: 'EXPIRED',
  resident: {
    id: 'res-6',
    fullName: 'Trần Minh Quân',
    cccd: '001090000006',
    householdCode: 'HK-P3001',
    apartmentCode: 'P3001',
  },
};

describe('TemporaryResidencePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Cán bộ A', role: 'STAFF' },
    });
  });

  it('renders temporary residence records and badges', async () => {
    vi.spyOn(residentService, 'getTemporaryResidences').mockResolvedValue({
      data: [ACTIVE_RECORD, EXPIRED_RECORD],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    render(<TemporaryResidencePage />);

    expect(await screen.findByText('Nguyễn Văn Bảo')).toBeInTheDocument();
    expect(screen.getByText('Trần Minh Quân')).toBeInTheDocument();
    expect(screen.getAllByText('Tạm trú').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Tạm vắng').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Đang hiệu lực').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Đã hết hạn').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByLabelText('Gia hạn Nguyễn Văn Bảo')).toBeInTheDocument();
    expect(screen.queryByLabelText('Gia hạn Trần Minh Quân')).not.toBeInTheDocument();
  });

  it('applies search, type, and status filters and resets', async () => {
    const getSpy = vi.spyOn(residentService, 'getTemporaryResidences').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    render(<TemporaryResidencePage />);
    await waitFor(() => expect(getSpy).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Tìm khai báo'), { target: { value: 'Bảo' } });
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'Bảo', page: 1, limit: 20 })
      )
    );

    fireEvent.change(screen.getByLabelText('Lọc loại khai báo'), {
      target: { value: 'TEMPORARY_ABSENCE' },
    });
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: 'Bảo',
          type: 'TEMPORARY_ABSENCE',
          page: 1,
        })
      )
    );

    fireEvent.change(screen.getByLabelText('Lọc trạng thái khai báo'), {
      target: { value: 'ACTIVE' },
    });
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({
          type: 'TEMPORARY_ABSENCE',
          status: 'ACTIVE',
          page: 1,
        })
      )
    );

    fireEvent.click(screen.getByRole('button', { name: /Đặt lại/i }));
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith({
        search: '',
        type: '',
        status: '',
        page: 1,
        limit: 20,
      })
    );
  });

  it('hides management actions for ACCOUNTANT role', async () => {
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Kế toán B', role: 'ACCOUNTANT' },
    });
    vi.spyOn(residentService, 'getTemporaryResidences').mockResolvedValue({
      data: [ACTIVE_RECORD],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    render(<TemporaryResidencePage />);

    expect(await screen.findByText('Nguyễn Văn Bảo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đăng ký khai báo/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Gia hạn Nguyễn Văn Bảo')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Kết thúc Nguyễn Văn Bảo')).not.toBeInTheDocument();
  });

  it('validates endDate >= startDate and creates temporary residence declaration', async () => {
    vi.spyOn(residentService, 'getTemporaryResidences').mockResolvedValue({
      data: [ACTIVE_RECORD],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    vi.spyOn(residentService, 'getResidents').mockResolvedValue({
      data: [
        {
          id: 'res-4',
          fullName: 'Nguyễn Văn Bảo',
          household: { apartmentCode: '601' },
        },
      ],
      meta: { total: 1 },
    });
    const createSpy = vi.spyOn(residentService, 'createTemporaryResidence').mockResolvedValue({
      data: { temporaryResidence: ACTIVE_RECORD },
      meta: null,
    });

    render(<TemporaryResidencePage />);
    fireEvent.click(await screen.findByRole('button', { name: /Đăng ký khai báo/i }));
    await waitFor(() => expect(screen.getByText(/Nguyễn Văn Bảo — Căn 601/)).toBeInTheDocument());

    const dialog = screen.getByRole('dialog');
    fireEvent.change(screen.getByLabelText('Loại khai báo'), {
      target: { value: 'TEMPORARY_ABSENCE' },
    });
    fireEvent.change(screen.getByLabelText('Ngày bắt đầu'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('Ngày kết thúc (tùy chọn)'), {
      target: { value: '2026-12-01' },
    });
    fireEvent.change(screen.getByLabelText('Địa chỉ tạm trú / nơi đến'), {
      target: { value: 'Hải Phòng' },
    });
    fireEvent.change(screen.getByLabelText('Lý do'), { target: { value: 'Công tác dài hạn' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Đăng ký' }));

    expect(
      await screen.findByText('Ngày kết thúc không được trước ngày bắt đầu.')
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Ngày kết thúc (tùy chọn)'), {
      target: { value: '2026-12-25' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Đăng ký' }));

    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith({
        residentId: 'res-4',
        type: 'TEMPORARY_ABSENCE',
        startDate: '2026-12-10',
        endDate: '2026-12-25',
        address: 'Hải Phòng',
        reason: 'Công tác dài hạn',
      })
    );
  });

  it('validates and submits renew endDate and status CANCELLED updates', async () => {
    vi.spyOn(residentService, 'getTemporaryResidences').mockResolvedValue({
      data: [ACTIVE_RECORD],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    const updateSpy = vi.spyOn(residentService, 'updateTemporaryResidence').mockResolvedValue({
      data: { temporaryResidence: ACTIVE_RECORD },
      meta: null,
    });

    render(<TemporaryResidencePage />);
    fireEvent.click(await screen.findByLabelText('Gia hạn Nguyễn Văn Bảo'));

    fireEvent.change(screen.getByLabelText('Ngày kết thúc mới'), {
      target: { value: '2026-09-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu gia hạn' }));
    expect(
      await screen.findByText('Ngày kết thúc không được trước ngày bắt đầu.')
    ).toBeInTheDocument();
    expect(updateSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Ngày kết thúc mới'), {
      target: { value: '2027-06-30' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu gia hạn' }));

    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith('tr-1', {
        endDate: '2027-06-30',
        address: 'Số 10 Nguyễn Trãi, Hà Nội',
        reason: 'Ở cùng gia đình anh trai',
      })
    );

    fireEvent.click(await screen.findByLabelText('Kết thúc Nguyễn Văn Bảo'));
    fireEvent.change(screen.getByLabelText('Trạng thái mới'), {
      target: { value: 'CANCELLED' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận kết thúc' }));

    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith('tr-1', {
        status: 'CANCELLED',
        endDate: '2027-03-31',
      })
    );
  });

  it('ignores stale out-of-order responses when search changes rapidly', async () => {
    const createDeferred = () => {
      let resolve;
      const promise = new Promise((res) => {
        resolve = res;
      });
      return { promise, resolve };
    };

    const initialDeferred = createDeferred();
    const searchADeferred = createDeferred();
    const searchBaoDeferred = createDeferred();

    vi.spyOn(residentService, 'getTemporaryResidences').mockImplementation((params) => {
      if (params.search === 'A') return searchADeferred.promise;
      if (params.search === 'Bảo') return searchBaoDeferred.promise;
      return initialDeferred.promise;
    });

    render(<TemporaryResidencePage />);
    initialDeferred.resolve({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    const input = screen.getByLabelText('Tìm khai báo');
    fireEvent.change(input, { target: { value: 'A' } });
    fireEvent.change(input, { target: { value: 'Bảo' } });

    searchBaoDeferred.resolve({
      data: [ACTIVE_RECORD],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    expect(await screen.findByText('Nguyễn Văn Bảo')).toBeInTheDocument();

    searchADeferred.resolve({
      data: [EXPIRED_RECORD],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Văn Bảo')).toBeInTheDocument();
      expect(screen.queryByText('Trần Minh Quân')).not.toBeInTheDocument();
    });
  });

  it('loads all active resident pages when totalPages exceeds 1', async () => {
    vi.spyOn(residentService, 'getTemporaryResidences').mockResolvedValue({
      data: [ACTIVE_RECORD],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    const residentsSpy = vi
      .spyOn(residentService, 'getResidents')
      .mockResolvedValueOnce({
        data: [
          {
            id: 'res-1',
            fullName: 'Cư dân trang 1',
            household: { apartmentCode: '101' },
          },
        ],
        meta: { total: 101, page: 1, limit: 100, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [
          {
            id: 'res-101',
            fullName: 'Cư dân trang 2',
            household: { apartmentCode: '1101' },
          },
        ],
        meta: { total: 101, page: 2, limit: 100, totalPages: 2 },
      });

    render(<TemporaryResidencePage />);
    fireEvent.click(await screen.findByRole('button', { name: /Đăng ký khai báo/i }));

    expect(await screen.findByText(/Cư dân trang 2 — Căn 1101/)).toBeInTheDocument();
    expect(residentsSpy).toHaveBeenNthCalledWith(1, { isActive: 'true', page: 1, limit: 100 });
    expect(residentsSpy).toHaveBeenNthCalledWith(2, { isActive: 'true', page: 2, limit: 100 });
  });

  it('defaults startDate using Vietnam timezone (UTC+7) around midnight UTC', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T17:30:00.000Z')); // 2026-12-20 00:30 UTC+7

    try {
      vi.spyOn(residentService, 'getTemporaryResidences').mockResolvedValue({
        data: [ACTIVE_RECORD],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
      vi.spyOn(residentService, 'getResidents').mockResolvedValue({
        data: [
          {
            id: 'res-4',
            fullName: 'Nguyễn Văn Bảo',
            household: { apartmentCode: '601' },
          },
        ],
        meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
      });

      render(<TemporaryResidencePage />);
      fireEvent.click(await screen.findByRole('button', { name: /Đăng ký khai báo/i }));
      await screen.findByText(/Nguyễn Văn Bảo — Căn 601/);

      expect(screen.getByLabelText('Ngày bắt đầu')).toHaveValue('2026-12-20');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('App route permissions for /temporary-residences', () => {
  const renderAppAtTempResidences = (user) => {
    vi.spyOn(AuthContext, 'AuthProvider').mockImplementation(({ children }) => children);
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user,
      login: vi.fn(),
      logout: vi.fn(),
    });
    window.history.pushState({}, '', '/temporary-residences');
    return render(<App />);
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('allows ACCOUNTANT to view /temporary-residences via App router without mutation buttons', async () => {
    const getSpy = vi.spyOn(residentService, 'getTemporaryResidences').mockResolvedValue({
      data: [ACTIVE_RECORD],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    try {
      renderAppAtTempResidences({ fullName: 'Kế toán B', role: 'ACCOUNTANT' });

      expect(await screen.findByText('Quản lý Tạm trú / Tạm vắng')).toBeInTheDocument();
      expect(await screen.findByText('Nguyễn Văn Bảo')).toBeInTheDocument();
      expect(getSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('link', { name: 'Tạm trú / Tạm vắng' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Đăng ký khai báo/i })).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Gia hạn Nguyễn Văn Bảo')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Kết thúc Nguyễn Văn Bảo')).not.toBeInTheDocument();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });

  it('allows STAFF to view and manage /temporary-residences via App router', async () => {
    const getSpy = vi.spyOn(residentService, 'getTemporaryResidences').mockResolvedValue({
      data: [ACTIVE_RECORD],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    try {
      renderAppAtTempResidences({ fullName: 'Cán bộ A', role: 'STAFF' });

      expect(await screen.findByText('Quản lý Tạm trú / Tạm vắng')).toBeInTheDocument();
      expect(await screen.findByText('Nguyễn Văn Bảo')).toBeInTheDocument();
      expect(getSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('button', { name: /Đăng ký khai báo/i })).toBeInTheDocument();
      expect(screen.getByLabelText('Gia hạn Nguyễn Văn Bảo')).toBeInTheDocument();
      expect(screen.getByLabelText('Kết thúc Nguyễn Văn Bảo')).toBeInTheDocument();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });
});
