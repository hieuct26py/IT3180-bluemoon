import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HouseholdDetailPage } from '../../pages/HouseholdDetailPage';
import * as AuthContext from '../../context/AuthContext';
import { residentService } from '../../services/residentService';

const SAMPLE_HOUSEHOLD = {
  id: 'hh-1',
  householdCode: 'HK-601',
  status: 'ACTIVE',
  moveInDate: '2024-01-15T00:00:00.000Z',
  moveOutDate: null,
  headResidentId: 'res-1',
  apartment: { id: 'apt-601', code: '601', floor: 6, areaSqm: 78 },
  headResident: { id: 'res-1', fullName: 'Nguyễn Văn An', phone: '0912345678' },
  residents: [
    {
      id: 'res-1',
      fullName: 'Nguyễn Văn An',
      cccd: '001090000001',
      dateOfBirth: '1988-02-10T00:00:00.000Z',
      gender: 'MALE',
      relationshipToHead: 'Chủ hộ',
      residencyStatus: 'PERMANENT',
      isActive: true,
    },
    {
      id: 'res-2',
      fullName: 'Lê Thị Bình',
      cccd: '001092000002',
      dateOfBirth: '1991-06-20T00:00:00.000Z',
      gender: 'FEMALE',
      relationshipToHead: 'Vợ',
      residencyStatus: 'PERMANENT',
      isActive: true,
    },
  ],
};

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={['/households/hh-1']}>
      <Routes>
        <Route path="/households/:id" element={<HouseholdDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('HouseholdDetailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Cán bộ A', role: 'STAFF' },
    });
    vi.spyOn(residentService, 'getHouseholdById').mockResolvedValue({
      data: { household: SAMPLE_HOUSEHOLD },
      meta: null,
    });
  });

  it('renders household summary, members, and payment history tab', async () => {
    vi.spyOn(residentService, 'getHouseholdPaymentHistory').mockResolvedValue({
      data: [
        {
          id: 'pay-1',
          receiptCode: 'PT-2026-001',
          paymentDate: '2026-12-10T00:00:00.000Z',
          payerName: 'Nguyễn Văn An',
          method: 'BANK_TRANSFER',
          amount: 1200000,
          status: 'COMPLETED',
        },
      ],
      meta: null,
    });

    renderDetail();

    expect(await screen.findByText('Hộ khẩu HK-601')).toBeInTheDocument();
    expect(screen.getByText('Lê Thị Bình')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Lịch sử nộp phí/i }));
    expect(await screen.findByText('PT-2026-001')).toBeInTheDocument();
    expect(screen.getByText('1.200.000 đ')).toBeInTheDocument();
  });

  it('hides change-head and split actions for ACCOUNTANT', async () => {
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { fullName: 'Kế toán B', role: 'ACCOUNTANT' },
    });
    vi.spyOn(residentService, 'getHouseholdPaymentHistory').mockResolvedValue({
      data: [],
      meta: null,
    });

    renderDetail();

    expect(await screen.findByText('Hộ khẩu HK-601')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đổi chủ hộ/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tách hộ/i })).not.toBeInTheDocument();
  });

  it('opens change-head modal and submits new head', async () => {
    vi.spyOn(residentService, 'getHouseholdPaymentHistory').mockResolvedValue({
      data: [],
      meta: null,
    });
    const changeHeadSpy = vi.spyOn(residentService, 'changeHouseholdHead').mockResolvedValue({
      data: { household: SAMPLE_HOUSEHOLD },
      meta: null,
    });

    renderDetail();
    expect(await screen.findByRole('button', { name: /Đổi chủ hộ/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Đổi chủ hộ/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đổi chủ hộ' }));

    await waitFor(() =>
      expect(changeHeadSpy).toHaveBeenCalledWith('hh-1', {
        newHeadResidentId: 'res-2',
        relationships: [{ residentId: 'res-1', relationshipToHead: 'Thành viên' }],
      })
    );
  });

  it('opens split-household modal and submits selected member', async () => {
    vi.spyOn(residentService, 'getHouseholdPaymentHistory').mockResolvedValue({
      data: [],
      meta: null,
    });
    vi.spyOn(residentService, 'getApartments').mockResolvedValue({
      data: [{ id: 'apt-602', code: '602', floor: 6 }],
      meta: { total: 1 },
    });
    const splitSpy = vi.spyOn(residentService, 'splitHousehold').mockResolvedValue({
      data: {
        sourceHousehold: SAMPLE_HOUSEHOLD,
        newHousehold: { id: 'hh-2', householdCode: 'HK-602' },
      },
      meta: null,
    });

    renderDetail();
    expect(await screen.findByRole('button', { name: /Tách hộ/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tách hộ/i }));
    await waitFor(() => expect(screen.getByText('602 — Tầng 6')).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Mã hộ khẩu mới'), { target: { value: 'hk-602' } });
    fireEvent.change(screen.getByLabelText('Căn hộ đích'), { target: { value: 'apt-602' } });
    fireEvent.click(screen.getByLabelText(/Lê Thị Bình/i));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận tách hộ' }));

    await waitFor(() =>
      expect(splitSpy).toHaveBeenCalledWith(
        'hh-1',
        expect.objectContaining({
          householdCode: 'HK-602',
          apartmentId: 'apt-602',
          residentIds: ['res-2'],
          newHeadResidentId: 'res-2',
          relationships: [],
        })
      )
    );
    expect(await screen.findByText(/HK-602/)).toBeInTheDocument();
  });

  it('loads all apartment pages in split-household modal and submits page-2 apartment', async () => {
    vi.spyOn(residentService, 'getHouseholdPaymentHistory').mockResolvedValue({
      data: [],
      meta: null,
    });
    const getApartmentsSpy = vi
      .spyOn(residentService, 'getApartments')
      .mockResolvedValueOnce({
        data: [{ id: 'apt-100', code: '100', floor: 1 }],
        meta: { page: 1, limit: 100, total: 101, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'apt-101', code: '101', floor: 10 }],
        meta: { page: 2, limit: 100, total: 101, totalPages: 2 },
      });
    const splitSpy = vi.spyOn(residentService, 'splitHousehold').mockResolvedValue({
      data: {
        sourceHousehold: SAMPLE_HOUSEHOLD,
        newHousehold: { id: 'hh-3', householdCode: 'HK-101' },
      },
      meta: null,
    });

    renderDetail();
    expect(await screen.findByRole('button', { name: /Tách hộ/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tách hộ/i }));
    await waitFor(() => expect(screen.getByText('101 — Tầng 10')).toBeInTheDocument());
    expect(getApartmentsSpy).toHaveBeenNthCalledWith(1, { page: 1, limit: 100 });
    expect(getApartmentsSpy).toHaveBeenNthCalledWith(2, { page: 2, limit: 100 });

    fireEvent.change(screen.getByLabelText('Mã hộ khẩu mới'), { target: { value: 'hk-101' } });
    fireEvent.change(screen.getByLabelText('Căn hộ đích'), { target: { value: 'apt-101' } });
    fireEvent.click(screen.getByLabelText(/Lê Thị Bình/i));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận tách hộ' }));

    await waitFor(() =>
      expect(splitSpy).toHaveBeenCalledWith(
        'hh-1',
        expect.objectContaining({
          householdCode: 'HK-101',
          apartmentId: 'apt-101',
          residentIds: ['res-2'],
          newHeadResidentId: 'res-2',
        })
      )
    );
  });
});
