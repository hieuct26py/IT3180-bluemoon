import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResidentHistoryPage } from '../../pages/ResidentHistoryPage';
import { residentService } from '../../services/residentService';

const SAMPLE_HISTORIES = [
  {
    id: 'hist-1',
    changeType: 'MOVE_IN',
    changeDate: '2026-01-15',
    note: 'Chuyển đến căn hộ 601',
    resident: { id: 'res-1', fullName: 'Nguyễn Văn An' },
    household: { id: 'hh-1', householdCode: 'HK-601' },
    recordedBy: { id: 'user-1', fullName: 'Cán bộ A' },
  },
  {
    id: 'hist-2',
    changeType: 'CHANGE_HEAD',
    changeDate: '2026-05-20',
    note: 'Đổi chủ hộ sang Lê Thị Dung',
    resident: { id: 'res-2', fullName: 'Lê Thị Dung' },
    household: { id: 'hh-1', householdCode: 'HK-601' },
    recordedBy: { id: 'user-1', fullName: 'Cán bộ A' },
  },
];

function renderPage() {
  return render(
    <MemoryRouter>
      <ResidentHistoryPage />
    </MemoryRouter>
  );
}

describe('ResidentHistoryPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: [
        { id: 'hh-1', householdCode: 'HK-601', apartment: { code: '601' } },
        { id: 'hh-2', householdCode: 'HK-701', apartment: { code: '701' } },
      ],
      meta: { total: 2 },
    });
  });

  it('renders resident history rows and change type badges', async () => {
    vi.spyOn(residentService, 'getResidentHistory').mockResolvedValue({
      data: SAMPLE_HISTORIES,
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    renderPage();

    expect(await screen.findByText('Nguyễn Văn An')).toBeInTheDocument();
    expect(screen.getByText('Lê Thị Dung')).toBeInTheDocument();
    expect(screen.getByText('Chuyển đến căn hộ 601')).toBeInTheDocument();
    expect(screen.getAllByText('Chuyển đến').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Đổi chủ hộ').length).toBeGreaterThanOrEqual(2);
  });

  it('applies changeType, householdId, from, and to filters and resets', async () => {
    const historySpy = vi.spyOn(residentService, 'getResidentHistory').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    renderPage();
    await waitFor(() => expect(historySpy).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Lọc loại biến động'), {
      target: { value: 'SPLIT' },
    });
    await waitFor(() =>
      expect(historySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ changeType: 'SPLIT', page: 1, limit: 20 })
      )
    );

    fireEvent.change(screen.getByLabelText('Lọc theo hộ khẩu'), {
      target: { value: 'hh-2' },
    });
    await waitFor(() =>
      expect(historySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ changeType: 'SPLIT', householdId: 'hh-2', page: 1 })
      )
    );

    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '2026-12-31' } });
    await waitFor(() =>
      expect(historySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({
          changeType: 'SPLIT',
          householdId: 'hh-2',
          from: '2026-01-01',
          to: '2026-12-31',
          page: 1,
        })
      )
    );

    fireEvent.click(screen.getByRole('button', { name: /Đặt lại/i }));
    await waitFor(() =>
      expect(historySpy).toHaveBeenLastCalledWith({
        changeType: '',
        householdId: '',
        from: '',
        to: '',
        page: 1,
        limit: 20,
      })
    );
  });

  it('shows validation error when to date is before from date', async () => {
    const historySpy = vi.spyOn(residentService, 'getResidentHistory').mockResolvedValue({
      data: SAMPLE_HISTORIES,
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    renderPage();
    await waitFor(() => expect(historySpy).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-10-10' } });
    await waitFor(() => expect(historySpy).toHaveBeenCalledTimes(2));

    fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '2026-10-01' } });

    expect(
      await screen.findByText('Ngày kết thúc không được trước ngày bắt đầu.')
    ).toBeInTheDocument();
    expect(historySpy).toHaveBeenCalledTimes(2);
  });
});
