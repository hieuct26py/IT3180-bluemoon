import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApartmentListPage } from '../../pages/ApartmentListPage';
import * as AuthContext from '../../context/AuthContext';
import { residentService } from '../../services/residentService';

describe('ApartmentListPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Cán bộ A', role: 'STAFF' },
    });
  });

  it('renders apartment list and status badges', async () => {
    vi.spyOn(residentService, 'getApartments').mockResolvedValue({
      data: [
        { id: 'apt-1', code: '601', floor: 6, areaSqm: 78.5, type: 'RESIDENTIAL', status: 'OCCUPIED' },
        { id: 'apt-2', code: 'K101', floor: 1, areaSqm: 45, type: 'KIOSK', status: 'VACANT' },
      ],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    render(<ApartmentListPage />);

    expect(await screen.findByText('601')).toBeInTheDocument();
    expect(screen.getByText('K101')).toBeInTheDocument();
    expect(screen.getByText('78,5 m²')).toBeInTheDocument();
    expect(screen.getAllByText('Kiot (Tầng 1)').length).toBeGreaterThanOrEqual(2);
  });

  it('applies floor and status filters', async () => {
    const getSpy = vi.spyOn(residentService, 'getApartments').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    render(<ApartmentListPage />);
    await waitFor(() => expect(getSpy).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Lọc theo tầng'), { target: { value: '6' } });
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ floor: '6', page: 1, limit: 20 })
      )
    );

    fireEvent.change(screen.getByLabelText('Lọc theo trạng thái'), {
      target: { value: 'VACANT' },
    });
    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ floor: '6', status: 'VACANT', page: 1 })
      )
    );
  });

  it('hides create button for ACCOUNTANT role', async () => {
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Kế toán B', role: 'ACCOUNTANT' },
    });
    vi.spyOn(residentService, 'getApartments').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    render(<ApartmentListPage />);
    await waitFor(() =>
      expect(screen.getByText('Không tìm thấy căn hộ nào phù hợp bộ lọc.')).toBeInTheDocument()
    );
    expect(screen.queryByRole('button', { name: /Thêm căn hộ/i })).not.toBeInTheDocument();
  });

  it('submits create apartment modal for STAFF', async () => {
    vi.spyOn(residentService, 'getApartments').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });
    const createSpy = vi.spyOn(residentService, 'createApartment').mockResolvedValue({
      data: { id: 'apt-new', code: '1205' },
      meta: null,
    });

    render(<ApartmentListPage />);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Thêm căn hộ/i })).toBeInTheDocument()
    );

    fireEvent.click(screen.getByRole('button', { name: /Thêm căn hộ/i }));
    fireEvent.change(screen.getByLabelText('Mã căn hộ'), { target: { value: '1205' } });
    fireEvent.change(screen.getByLabelText('Tầng (1–30)'), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText('Diện tích (m²)'), { target: { value: '82.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu căn hộ' }));

    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith({
        code: '1205',
        floor: 12,
        areaSqm: 82.5,
        type: 'RESIDENTIAL',
        status: 'VACANT',
      })
    );
  });
});
