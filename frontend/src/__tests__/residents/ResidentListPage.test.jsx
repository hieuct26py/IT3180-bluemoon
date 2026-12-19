import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResidentListPage } from '../../pages/ResidentListPage';
import * as AuthContext from '../../context/AuthContext';
import { residentService } from '../../services/residentService';

const HEAD_RESIDENT = {
  id: 'res-1',
  fullName: 'Nguyễn Văn An',
  cccd: '001090000001',
  dateOfBirth: '1990-05-15',
  gender: 'MALE',
  phone: '0911000001',
  relationshipToHead: 'Chủ hộ',
  residencyStatus: 'PERMANENT',
  isHead: true,
  isActive: true,
  household: { id: 'hh-1', householdCode: 'HK-601', apartmentCode: '601' },
};

const MEMBER_RESIDENT = {
  id: 'res-2',
  fullName: 'Lê Thị Dung',
  cccd: '001090000002',
  dateOfBirth: '1994-03-10',
  gender: 'FEMALE',
  phone: '0911000002',
  relationshipToHead: 'Vợ',
  residencyStatus: 'TEMPORARY_RESIDENT',
  isHead: false,
  isActive: true,
  household: { id: 'hh-1', householdCode: 'HK-601', apartmentCode: '601' },
};

function renderPage() {
  return render(
    <MemoryRouter>
      <ResidentListPage />
    </MemoryRouter>
  );
}

describe('ResidentListPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Cán bộ A', role: 'STAFF' },
    });
  });

  it('renders residents list with badges and household links', async () => {
    vi.spyOn(residentService, 'getResidents').mockResolvedValue({
      data: [HEAD_RESIDENT, MEMBER_RESIDENT],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    renderPage();

    expect(await screen.findByText('Nguyễn Văn An')).toBeInTheDocument();
    expect(screen.getByText('Lê Thị Dung')).toBeInTheDocument();
    expect(screen.getAllByText('Thường trú').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Tạm trú').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('HK-601 (601)').length).toBe(2);
  });

  it('applies search, residencyStatus, and isActive filters and resets', async () => {
    const getSpy = vi.spyOn(residentService, 'getResidents').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    renderPage();
    await waitFor(() => expect(getSpy).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Tìm nhân khẩu'), { target: { value: 'An' } });
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'An', page: 1, limit: 20 })
      )
    );

    fireEvent.change(screen.getByLabelText('Lọc tình trạng cư trú'), {
      target: { value: 'TEMPORARY_ABSENT' },
    });
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'An', residencyStatus: 'TEMPORARY_ABSENT', page: 1 })
      )
    );

    fireEvent.change(screen.getByLabelText('Lọc trạng thái hồ sơ'), {
      target: { value: 'false' },
    });
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ isActive: 'false', page: 1 })
      )
    );

    fireEvent.click(screen.getByRole('button', { name: /Đặt lại/i }));
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith({
        search: '',
        residencyStatus: '',
        isActive: 'true',
        page: 1,
        limit: 20,
      })
    );
  });

  it('hides management actions for ACCOUNTANT role', async () => {
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Kế toán B', role: 'ACCOUNTANT' },
    });
    vi.spyOn(residentService, 'getResidents').mockResolvedValue({
      data: [HEAD_RESIDENT, MEMBER_RESIDENT],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    renderPage();

    expect(await screen.findByText('Nguyễn Văn An')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Thêm nhân khẩu/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Sửa Nguyễn Văn An')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Chuyển đi Lê Thị Dung')).not.toBeInTheDocument();
  });

  it('opens create modal and submits new resident with BIRTH changeType', async () => {
    vi.spyOn(residentService, 'getResidents').mockResolvedValue({
      data: [HEAD_RESIDENT],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: [
        {
          id: 'hh-1',
          householdCode: 'HK-601',
          apartment: { code: '601' },
          headResident: { fullName: 'Nguyễn Văn An' },
        },
      ],
      meta: { total: 1 },
    });
    const createSpy = vi.spyOn(residentService, 'createResident').mockResolvedValue({
      data: { resident: MEMBER_RESIDENT },
      meta: null,
    });

    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Thêm nhân khẩu/i }));
    await waitFor(() =>
      expect(screen.getByText(/HK-601 \(601\) — Nguyễn Văn An/)).toBeInTheDocument()
    );

    fireEvent.change(screen.getByLabelText('Họ và tên'), { target: { value: 'Nguyễn Gia Huy' } });
    fireEvent.change(screen.getByLabelText('Ngày sinh'), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByLabelText('Giới tính'), { target: { value: 'MALE' } });
    fireEvent.change(screen.getByLabelText('Quan hệ với chủ hộ'), { target: { value: 'Con' } });
    fireEvent.change(screen.getByLabelText('Loại biến động'), { target: { value: 'BIRTH' } });
    fireEvent.change(screen.getByLabelText('Ngày biến động'), { target: { value: '2026-10-02' } });
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Thêm nhân khẩu' }));

    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith({
        householdId: 'hh-1',
        fullName: 'Nguyễn Gia Huy',
        cccd: null,
        dateOfBirth: '2026-10-01',
        gender: 'MALE',
        phone: null,
        relationshipToHead: 'Con',
        changeType: 'BIRTH',
        changeDate: '2026-10-02',
        note: null,
      })
    );
  });

  it('excludes relationshipToHead when editing household head and sends it for non-head', async () => {
    vi.spyOn(residentService, 'getResidents').mockResolvedValue({
      data: [HEAD_RESIDENT, MEMBER_RESIDENT],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });
    const updateSpy = vi.spyOn(residentService, 'updateResident').mockResolvedValue({
      data: { resident: HEAD_RESIDENT },
      meta: null,
    });

    renderPage();
    fireEvent.click(await screen.findByLabelText('Sửa Nguyễn Văn An'));

    expect(screen.queryByLabelText('Quan hệ với chủ hộ')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Số điện thoại (tùy chọn)'), {
      target: { value: '0988777666' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(1));
    const [updatedId, payload] = updateSpy.mock.calls[0];
    expect(updatedId).toBe('res-1');
    expect(payload).not.toHaveProperty('relationshipToHead');
    expect(payload.phone).toBe('0988777666');

    fireEvent.click(screen.getByLabelText('Sửa Lê Thị Dung'));
    fireEvent.change(screen.getByLabelText('Quan hệ với chủ hộ'), { target: { value: 'Vợ cả' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(2));
    expect(updateSpy.mock.calls[1][1]).toEqual(
      expect.objectContaining({ relationshipToHead: 'Vợ cả' })
    );
  });

  it('shows head protection warning on delete for head and forwards query params for non-head', async () => {
    vi.spyOn(residentService, 'getResidents').mockResolvedValue({
      data: [HEAD_RESIDENT, MEMBER_RESIDENT],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });
    const deleteSpy = vi.spyOn(residentService, 'deleteResident').mockResolvedValue({
      data: { resident: { ...MEMBER_RESIDENT, isActive: false } },
      meta: null,
    });

    renderPage();
    fireEvent.click(await screen.findByLabelText('Chuyển đi Nguyễn Văn An'));

    expect(screen.getByText('Không thể xóa trực tiếp chủ hộ')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xác nhận' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Hủy' }));

    fireEvent.click(screen.getByLabelText('Chuyển đi Lê Thị Dung'));
    fireEvent.change(screen.getByLabelText('Loại biến động'), { target: { value: 'DEATH' } });
    fireEvent.change(screen.getByLabelText('Ngày biến động'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('Ghi chú'), {
      target: { value: 'Khai tử theo giấy báo' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));

    await waitFor(() =>
      expect(deleteSpy).toHaveBeenCalledWith('res-2', {
        changeType: 'DEATH',
        changeDate: '2026-12-10',
        note: 'Khai tử theo giấy báo',
      })
    );
  });

  it('ignores stale out-of-order responses when search changes rapidly', async () => {
    const createDeferred = () => {
      let resolve;
      let reject;
      const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };

    const initialDeferred = createDeferred();
    const searchADeferred = createDeferred();
    const searchAnDeferred = createDeferred();

    vi.spyOn(residentService, 'getResidents').mockImplementation((params) => {
      if (params.search === 'A') return searchADeferred.promise;
      if (params.search === 'An') return searchAnDeferred.promise;
      return initialDeferred.promise;
    });

    renderPage();
    initialDeferred.resolve({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    const input = screen.getByLabelText('Tìm nhân khẩu');
    fireEvent.change(input, { target: { value: 'A' } });
    fireEvent.change(input, { target: { value: 'An' } });

    searchAnDeferred.resolve({
      data: [HEAD_RESIDENT],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    expect(await screen.findByText('Nguyễn Văn An')).toBeInTheDocument();

    searchADeferred.resolve({
      data: [MEMBER_RESIDENT],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Văn An')).toBeInTheDocument();
      expect(screen.queryByText('Lê Thị Dung')).not.toBeInTheDocument();
    });
  });

  it('loads all active household pages when totalPages exceeds 1', async () => {
    vi.spyOn(residentService, 'getResidents').mockResolvedValue({
      data: [HEAD_RESIDENT],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    const householdsSpy = vi
      .spyOn(residentService, 'getHouseholds')
      .mockResolvedValueOnce({
        data: [
          {
            id: 'hh-1',
            householdCode: 'HK-001',
            apartment: { code: '101' },
            headResident: { fullName: 'Chủ hộ 1' },
          },
        ],
        meta: { total: 101, page: 1, limit: 100, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [
          {
            id: 'hh-101',
            householdCode: 'HK-101',
            apartment: { code: '1101' },
            headResident: { fullName: 'Chủ hộ 101' },
          },
        ],
        meta: { total: 101, page: 2, limit: 100, totalPages: 2 },
      });

    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Thêm nhân khẩu/i }));

    expect(await screen.findByText(/HK-101 \(1101\) — Chủ hộ 101/)).toBeInTheDocument();
    expect(householdsSpy).toHaveBeenNthCalledWith(1, { status: 'ACTIVE', page: 1, limit: 100 });
    expect(householdsSpy).toHaveBeenNthCalledWith(2, { status: 'ACTIVE', page: 2, limit: 100 });
  });

  it('defaults changeDate using Vietnam timezone (UTC+7) around midnight UTC', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T17:30:00.000Z')); // 2026-12-20 00:30 UTC+7

    try {
      vi.spyOn(residentService, 'getResidents').mockResolvedValue({
        data: [MEMBER_RESIDENT],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
      vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
        data: [{ id: 'hh-1', householdCode: 'HK-601', apartment: { code: '601' } }],
        meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
      });

      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: /Thêm nhân khẩu/i }));
      expect(screen.getByLabelText('Ngày biến động')).toHaveValue('2026-12-20');

      fireEvent.click(screen.getByRole('button', { name: 'Hủy' }));
      fireEvent.click(screen.getByLabelText('Chuyển đi Lê Thị Dung'));
      expect(screen.getByLabelText('Ngày biến động')).toHaveValue('2026-12-20');
    } finally {
      vi.useRealTimers();
    }
  });
});
