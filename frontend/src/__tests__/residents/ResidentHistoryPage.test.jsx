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

  it('ignores stale out-of-order responses when history filters change rapidly', async () => {
    const createDeferred = () => {
      let resolve;
      const promise = new Promise((res) => {
        resolve = res;
      });
      return { promise, resolve };
    };

    const initialDeferred = createDeferred();
    const moveInDeferred = createDeferred();
    const splitDeferred = createDeferred();

    vi.spyOn(residentService, 'getResidentHistory').mockImplementation((params) => {
      if (params.changeType === 'MOVE_IN') return moveInDeferred.promise;
      if (params.changeType === 'SPLIT') return splitDeferred.promise;
      return initialDeferred.promise;
    });

    renderPage();
    initialDeferred.resolve({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    const select = screen.getByLabelText('Lọc loại biến động');
    fireEvent.change(select, { target: { value: 'MOVE_IN' } });
    fireEvent.change(select, { target: { value: 'SPLIT' } });

    splitDeferred.resolve({
      data: [SAMPLE_HISTORIES[1]],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    expect(await screen.findByText('Lê Thị Dung')).toBeInTheDocument();

    moveInDeferred.resolve({
      data: [SAMPLE_HISTORIES[0]],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    await waitFor(() => {
      expect(screen.getByText('Lê Thị Dung')).toBeInTheDocument();
      expect(screen.queryByText('Nguyễn Văn An')).not.toBeInTheDocument();
    });
  });

  it('loads all household pages into the filter select when totalPages exceeds 1', async () => {
    const householdsSpy = vi
      .spyOn(residentService, 'getHouseholds')
      .mockResolvedValueOnce({
        data: [{ id: 'hh-1', householdCode: 'HK-001', apartment: { code: '101' } }],
        meta: { total: 101, page: 1, limit: 100, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'hh-101', householdCode: 'HK-101', apartment: { code: '1101' } }],
        meta: { total: 101, page: 2, limit: 100, totalPages: 2 },
      });
    vi.spyOn(residentService, 'getResidentHistory').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    renderPage();

    expect(await screen.findByRole('option', { name: 'HK-101 (1101)' })).toBeInTheDocument();
    expect(householdsSpy).toHaveBeenNthCalledWith(1, { page: 1, limit: 100 });
    expect(householdsSpy).toHaveBeenNthCalledWith(2, { page: 2, limit: 100 });
  });
});
