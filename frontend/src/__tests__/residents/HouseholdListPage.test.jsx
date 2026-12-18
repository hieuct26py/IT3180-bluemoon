import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('HouseholdListPage', () => {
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
});
