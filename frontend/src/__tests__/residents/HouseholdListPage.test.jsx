import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HouseholdListPage } from '../../pages/HouseholdListPage';
import * as AuthContext from '../../context/AuthContext';
import { residentService } from '../../services/residentService';

function renderHouseholdList() {
  return render(
    <MemoryRouter>
      <HouseholdListPage />
    </MemoryRouter>
  );
}

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('HouseholdListPage', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Cán bộ A', role: 'STAFF' },
    });
  });

  it('renders household list with apartment, head resident, and detail links', async () => {
    vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: [
        {
          id: 'hh-1',
          householdCode: 'HK-601',
          status: 'ACTIVE',
          moveInDate: '2024-01-15T00:00:00.000Z',
          apartment: { id: 'apt-1', code: '601', floor: 6 },
          headResident: { id: 'res-1', fullName: 'Nguyễn Văn An', phone: '0912345678' },
          _count: { residents: 4 },
        },
      ],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    renderHouseholdList();

    expect(await screen.findByText('HK-601')).toBeInTheDocument();
    expect(screen.getByText('601 (Tầng 6)')).toBeInTheDocument();
    expect(screen.getByText('Nguyễn Văn An')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chi tiết' })).toHaveAttribute(
      'href',
      '/households/hh-1'
    );
  });

  it('filters households by search and status', async () => {
    const getSpy = vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    renderHouseholdList();
    await waitFor(() => expect(getSpy).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Tìm hộ khẩu'), { target: { value: 'HK-601' } });
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'HK-601', page: 1 })
      )
    );

    fireEvent.change(screen.getByLabelText('Lọc theo trạng thái hộ'), {
      target: { value: 'ACTIVE' },
    });
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'HK-601', status: 'ACTIVE', page: 1 })
      )
    );
  });

  it('hides add household button for ACCOUNTANT role', async () => {
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Kế toán B', role: 'ACCOUNTANT' },
    });
    vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    renderHouseholdList();
    await waitFor(() =>
      expect(screen.getByText('Không tìm thấy hộ khẩu nào phù hợp bộ lọc.')).toBeInTheDocument()
    );
    expect(screen.queryByRole('button', { name: /Thêm hộ khẩu/i })).not.toBeInTheDocument();
  });

  it('submits create household modal with head resident info', async () => {
    vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });
    vi.spyOn(residentService, 'getApartments').mockResolvedValue({
      data: [{ id: 'apt-601', code: '601', floor: 6, areaSqm: 75 }],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });
    const createSpy = vi.spyOn(residentService, 'createHousehold').mockResolvedValue({
      data: { household: { id: 'hh-new' } },
      meta: null,
    });

    renderHouseholdList();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Thêm hộ khẩu/i })).toBeInTheDocument()
    );

    fireEvent.click(screen.getByRole('button', { name: /Thêm hộ khẩu/i }));
    await waitFor(() => expect(screen.getByText('601 — Tầng 6 (75 m²)')).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Mã hộ khẩu'), { target: { value: 'hk-601' } });
    fireEvent.change(screen.getByLabelText('Căn hộ'), { target: { value: 'apt-601' } });
    fireEvent.change(screen.getByLabelText('Ngày chuyển đến'), {
      target: { value: '2026-12-18' },
    });
    fireEvent.change(screen.getByLabelText('Họ tên chủ hộ'), {
      target: { value: 'Trần Minh Tuấn' },
    });
    fireEvent.change(screen.getByLabelText('Ngày sinh'), { target: { value: '1990-05-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu hộ khẩu' }));

    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          householdCode: 'HK-601',
          apartmentId: 'apt-601',
          status: 'ACTIVE',
          moveInDate: '2026-12-18',
          headResident: expect.objectContaining({
            fullName: 'Trần Minh Tuấn',
            dateOfBirth: '1990-05-10',
            gender: 'MALE',
            relationshipToHead: 'Chủ hộ',
          }),
        })
      )
    );
  });

  it('loads all apartment pages in create modal and submits page-2 apartment', async () => {
    vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });
    const getApartmentsSpy = vi
      .spyOn(residentService, 'getApartments')
      .mockResolvedValueOnce({
        data: [{ id: 'apt-100', code: '100', floor: 1, areaSqm: 70 }],
        meta: { page: 1, limit: 100, total: 101, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'apt-101', code: '101', floor: 10, areaSqm: 85 }],
        meta: { page: 2, limit: 100, total: 101, totalPages: 2 },
      });
    const createSpy = vi.spyOn(residentService, 'createHousehold').mockResolvedValue({
      data: { household: { id: 'hh-101' } },
      meta: null,
    });

    renderHouseholdList();
    expect(await screen.findByRole('button', { name: /Thêm hộ khẩu/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Thêm hộ khẩu/i }));
    await waitFor(() => expect(screen.getByText('101 — Tầng 10 (85 m²)')).toBeInTheDocument());
    expect(getApartmentsSpy).toHaveBeenNthCalledWith(1, { page: 1, limit: 100 });
    expect(getApartmentsSpy).toHaveBeenNthCalledWith(2, { page: 2, limit: 100 });

    fireEvent.change(screen.getByLabelText('Mã hộ khẩu'), { target: { value: 'hk-101' } });
    fireEvent.change(screen.getByLabelText('Căn hộ'), { target: { value: 'apt-101' } });
    fireEvent.change(screen.getByLabelText('Họ tên chủ hộ'), {
      target: { value: 'Nguyễn Văn B' },
    });
    fireEvent.change(screen.getByLabelText('Ngày sinh'), { target: { value: '1992-01-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu hộ khẩu' }));

    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          householdCode: 'HK-101',
          apartmentId: 'apt-101',
        })
      )
    );
  });

  it('defaults moveInDate using Vietnam timezone (UTC+7) each time modal opens', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T17:30:00Z')); // 00:30 20/12 UTC+7

    vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });
    vi.spyOn(residentService, 'getApartments').mockResolvedValue({
      data: [{ id: 'apt-1', code: '101', floor: 1, areaSqm: 70 }],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });

    renderHouseholdList();
    expect(await screen.findByRole('button', { name: /Thêm hộ khẩu/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Thêm hộ khẩu/i }));
    expect(screen.getByLabelText('Ngày chuyển đến')).toHaveValue('2026-12-20');

    fireEvent.click(screen.getByRole('button', { name: 'Đóng hộp thoại' }));
    vi.setSystemTime(new Date('2026-12-20T17:30:00Z')); // 00:30 21/12 UTC+7

    fireEvent.click(screen.getByRole('button', { name: /Thêm hộ khẩu/i }));
    expect(screen.getByLabelText('Ngày chuyển đến')).toHaveValue('2026-12-21');
  });

  it('ignores stale out-of-order responses when search changes rapidly', async () => {
    const queryADeferred = createDeferred();
    const queryAnDeferred = createDeferred();

    vi.spyOn(residentService, 'getHouseholds').mockImplementation(({ search }) => {
      if (search === 'A') return queryADeferred.promise;
      if (search === 'An') return queryAnDeferred.promise;
      return Promise.resolve({
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
      });
    });

    renderHouseholdList();
    await waitFor(() =>
      expect(screen.getByText('Không tìm thấy hộ khẩu nào phù hợp bộ lọc.')).toBeInTheDocument()
    );

    const searchInput = screen.getByLabelText('Tìm hộ khẩu');
    fireEvent.change(searchInput, { target: { value: 'A' } });
    fireEvent.change(searchInput, { target: { value: 'An' } });

    queryAnDeferred.resolve({
      data: [
        {
          id: 'hh-an',
          householdCode: 'HK-AN',
          status: 'ACTIVE',
          moveInDate: '2024-01-15T00:00:00.000Z',
          apartment: { id: 'apt-an', code: '601', floor: 6 },
          headResident: { id: 'res-an', fullName: 'Nguyễn Văn An' },
          _count: { residents: 2 },
        },
      ],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    expect(await screen.findByText('HK-AN')).toBeInTheDocument();

    queryADeferred.resolve({
      data: [
        {
          id: 'hh-stale',
          householdCode: 'HK-STALE',
          status: 'ACTIVE',
          moveInDate: '2024-01-15T00:00:00.000Z',
          apartment: { id: 'apt-stale', code: '101', floor: 1 },
          headResident: { id: 'res-stale', fullName: 'Hộ Cũ' },
          _count: { residents: 1 },
        },
      ],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    await waitFor(() => {
      expect(screen.getByText('HK-AN')).toBeInTheDocument();
      expect(screen.queryByText('HK-STALE')).not.toBeInTheDocument();
    });
    expect(searchInput).toHaveValue('An');
  });
});
