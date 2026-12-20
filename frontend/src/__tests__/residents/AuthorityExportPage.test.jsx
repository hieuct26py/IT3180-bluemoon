import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import * as AuthContext from '../../context/AuthContext';
import { AuthorityExportPage } from '../../pages/AuthorityExportPage';
import { residentService } from '../../services/residentService';
import { statsService } from '../../services/statsService';

const HOUSEHOLDS_PAGE_1 = [
  {
    id: 'hh-1',
    householdCode: 'HK-601',
    apartment: { id: 'apt-601', code: '601', floor: 6 },
  },
  {
    id: 'hh-2',
    householdCode: 'HK-1202',
    apartment: { id: 'apt-1202', code: '1202', floor: 12 },
  },
];

const EXPORT_DATA = {
  generatedAt: '2026-12-20T15:00:00.000Z',
  households: [
    {
      id: 'hh-1',
      householdCode: 'HK-601',
      status: 'ACTIVE',
      apartment: { id: 'apt-601', code: '601', floor: 6 },
      residents: [
        {
          id: 'res-1',
          fullName: 'Nguyễn Văn An',
          cccd: '001090000001',
          dateOfBirth: '1990-02-14',
          gender: 'MALE',
          relationshipToHead: 'Chủ hộ',
          residencyStatus: 'PERMANENT',
        },
        {
          id: 'res-2',
          fullName: 'Trần Thị Bình',
          cccd: '001090000002',
          dateOfBirth: '1993-08-20',
          gender: 'FEMALE',
          relationshipToHead: 'Vợ',
          residencyStatus: 'TEMPORARY_RESIDENT',
        },
      ],
    },
  ],
  temporaryResidences: [
    {
      id: 'tr-1',
      type: 'TEMPORARY_RESIDENCE',
      startDate: '2026-10-01',
      endDate: '2027-03-31',
      address: 'Phòng 601, Chung cư BlueMoon',
      reason: 'Công tác dài hạn',
      status: 'ACTIVE',
      resident: {
        id: 'res-2',
        fullName: 'Trần Thị Bình',
        householdCode: 'HK-601',
        apartmentCode: '601',
      },
    },
  ],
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
      <AuthorityExportPage />
    </MemoryRouter>
  );
}

describe('AuthorityExportPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: HOUSEHOLDS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
  });

  it('renders summary counts, resident table, and temporary residence table', async () => {
    const exportSpy = vi.spyOn(residentService, 'getAuthorityExportData').mockResolvedValue({
      data: EXPORT_DATA,
      meta: null,
    });

    renderPage();

    expect(screen.getByText('Xuất Dữ liệu Cơ quan chức năng')).toBeInTheDocument();
    expect(screen.getByText('Đang tải dữ liệu xem trước...')).toBeInTheDocument();

    expect(await screen.findByText('Nguyễn Văn An')).toBeInTheDocument();
    expect(screen.getByText('Danh sách nhân khẩu theo hộ (2)')).toBeInTheDocument();
    expect(screen.getByText('Hồ sơ Tạm trú / Tạm vắng đang hiệu lực (1)')).toBeInTheDocument();

    const householdLink = screen.getAllByRole('link', { name: 'HK-601' })[0];
    expect(householdLink).toHaveAttribute('href', '/households/hh-1');
    const apartmentCells = screen.getAllByText('601 (T.6)');
    expect(apartmentCells).toHaveLength(2);
    expect(screen.getByText('001090000001')).toBeInTheDocument();
    expect(screen.getByText('Phòng 601, Chung cư BlueMoon')).toBeInTheDocument();
    expect(screen.getByText('Công tác dài hạn')).toBeInTheDocument();
    expect(exportSpy).toHaveBeenCalledWith({
      floor: '',
      householdId: '',
      residencyStatus: '',
    });
  });

  it('applies floor, household, and residencyStatus filters, ignores stale responses, and resets', async () => {
    const floor6Deferred = createDeferred();
    const householdDeferred = createDeferred();

    const getSpy = vi
      .spyOn(residentService, 'getAuthorityExportData')
      .mockImplementation((params) => {
        if (params.floor === '6' && !params.householdId && !params.residencyStatus) {
          return floor6Deferred.promise;
        }
        if (params.floor === '6' && params.householdId === 'hh-1' && !params.residencyStatus) {
          return householdDeferred.promise;
        }
        if (
          params.floor === '6' &&
          params.householdId === 'hh-1' &&
          params.residencyStatus === 'TEMPORARY_RESIDENT'
        ) {
          return Promise.resolve({
            data: {
              generatedAt: '2026-12-20T15:05:00.000Z',
              households: [
                {
                  ...EXPORT_DATA.households[0],
                  residents: [EXPORT_DATA.households[0].residents[1]],
                },
              ],
              temporaryResidences: EXPORT_DATA.temporaryResidences,
            },
          });
        }
        return Promise.resolve({ data: EXPORT_DATA });
      });

    renderPage();

    expect(await screen.findByText('Nguyễn Văn An')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('option', { name: 'HK-601 — P.601' })).toBeInTheDocument()
    );

    fireEvent.change(screen.getByLabelText('Lọc theo tầng'), { target: { value: '6' } });
    fireEvent.change(screen.getByLabelText('Lọc theo hộ khẩu'), { target: { value: 'hh-1' } });
    fireEvent.change(screen.getByLabelText('Lọc tình trạng cư trú'), {
      target: { value: 'TEMPORARY_RESIDENT' },
    });

    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith({
        floor: '6',
        householdId: 'hh-1',
        residencyStatus: 'TEMPORARY_RESIDENT',
      })
    );

    expect(await screen.findByText('Danh sách nhân khẩu theo hộ (1)')).toBeInTheDocument();
    expect(screen.queryByText('Nguyễn Văn An')).not.toBeInTheDocument();

    // Stale responses resolving out-of-order must not overwrite the latest filtered result
    floor6Deferred.resolve({ data: EXPORT_DATA });
    householdDeferred.resolve({ data: EXPORT_DATA });

    await waitFor(() => {
      expect(screen.getByText('Danh sách nhân khẩu theo hộ (1)')).toBeInTheDocument();
      expect(screen.queryByText('Nguyễn Văn An')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Đặt lại/i }));

    await waitFor(() =>
      expect(getSpy).toHaveBeenLastCalledWith({
        floor: '',
        householdId: '',
        residencyStatus: '',
      })
    );
    expect(await screen.findByText('Danh sách nhân khẩu theo hộ (2)')).toBeInTheDocument();
  });

  it('switches to JSON preview tab and renders formatted JSON payload', async () => {
    vi.spyOn(residentService, 'getAuthorityExportData').mockResolvedValue({
      data: EXPORT_DATA,
    });

    renderPage();
    expect(await screen.findByText('Nguyễn Văn An')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xem trước JSON/i }));

    const jsonPre = await screen.findByLabelText('Nội dung JSON xuất cơ quan chức năng');
    expect(jsonPre.textContent).toContain('"householdCode": "HK-601"');
    expect(jsonPre.textContent).toContain('"fullName": "Nguyễn Văn An"');
    expect(jsonPre.textContent).toContain('"temporaryResidences"');

    fireEvent.click(screen.getByRole('button', { name: /Bảng xem trước/i }));
    expect(await screen.findByText('Danh sách nhân khẩu theo hộ (2)')).toBeInTheDocument();
  });

  it('renders empty state and supports preview error retry', async () => {
    const getSpy = vi
      .spyOn(residentService, 'getAuthorityExportData')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi máy chủ khi tải xem trước.' } } },
      })
      .mockResolvedValueOnce({
        data: {
          generatedAt: '2026-12-20T15:10:00.000Z',
          households: [],
          temporaryResidences: [],
        },
      });

    renderPage();

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi máy chủ khi tải xem trước.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Thử lại/i }));

    expect(
      await screen.findByText('Không có dữ liệu cư trú phù hợp với bộ lọc.')
    ).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledTimes(2);
  });

  it('downloads Excel (.xlsx) and CSV (.csv) with loading, notice, and error states', async () => {
    vi.spyOn(residentService, 'getAuthorityExportData').mockResolvedValue({
      data: EXPORT_DATA,
    });

    const xlsxDeferred = createDeferred();
    const downloadSpy = vi
      .spyOn(residentService, 'downloadAuthorityExport')
      .mockImplementationOnce(() => xlsxDeferred.promise)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce({
        response: {
          data: { error: { message: 'Không có quyền xuất CSV.' } },
        },
      });

    renderPage();
    expect(await screen.findByText('Nguyễn Văn An')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Lọc theo tầng'), { target: { value: '6' } });
    await waitFor(() =>
      expect(screen.getByLabelText('Lọc theo tầng')).toHaveValue('6')
    );

    const xlsxButton = screen.getByRole('button', { name: /Xuất Excel \(\.xlsx\)/i });
    const csvButton = screen.getByRole('button', { name: /Xuất CSV \(\.csv\)/i });

    fireEvent.click(xlsxButton);

    expect(screen.getByRole('button', { name: /Đang xuất Excel.../i })).toBeDisabled();
    expect(csvButton).toBeDisabled();
    expect(downloadSpy).toHaveBeenCalledWith({
      floor: '6',
      householdId: '',
      residencyStatus: '',
      format: 'xlsx',
    });

    xlsxDeferred.resolve(undefined);

    const xlsxNotice = await screen.findByRole('status');
    expect(within(xlsxNotice).getByText('Đã tải xuống tệp Excel (.xlsx) thành công.')).toBeInTheDocument();
    fireEvent.click(within(xlsxNotice).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xuất CSV \(\.csv\)/i }));
    expect(downloadSpy).toHaveBeenLastCalledWith({
      floor: '6',
      householdId: '',
      residencyStatus: '',
      format: 'csv',
    });
    expect(
      await screen.findByText('Đã tải xuống tệp CSV (.csv) thành công.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xuất CSV \(\.csv\)/i }));
    const errorAlert = await screen.findByRole('alert');
    expect(within(errorAlert).getByText('Không có quyền xuất CSV.')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    fireEvent.click(within(errorAlert).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('App route permissions for /reports/authority', () => {
  const renderAppAtAuthorityExport = (user) => {
    vi.spyOn(AuthContext, 'AuthProvider').mockImplementation(({ children }) => children);
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user,
      sessionStatus: 'authenticated',
      login: vi.fn(),
      logout: vi.fn(),
      retrySession: vi.fn(),
    });
    window.history.pushState({}, '', '/reports/authority');
    return render(<App />);
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('allows STAFF to access /reports/authority via App router', async () => {
    vi.spyOn(residentService, 'getHouseholds').mockResolvedValue({
      data: HOUSEHOLDS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    const exportSpy = vi.spyOn(residentService, 'getAuthorityExportData').mockResolvedValue({
      data: EXPORT_DATA,
    });

    try {
      renderAppAtAuthorityExport({ fullName: 'Cán bộ A', role: 'STAFF' });

      expect(await screen.findByText('Xuất Dữ liệu Cơ quan chức năng')).toBeInTheDocument();
      expect(await screen.findByText('Nguyễn Văn An')).toBeInTheDocument();
      expect(exportSpy).toHaveBeenCalledTimes(1);
    } finally {
      window.history.pushState({}, '', '/');
    }
  });

  it('redirects ACCOUNTANT away from /reports/authority to Dashboard', async () => {
    const exportSpy = vi.spyOn(residentService, 'getAuthorityExportData').mockResolvedValue({
      data: EXPORT_DATA,
    });
    vi.spyOn(statsService, 'getDashboardStats').mockResolvedValue({
      data: {
        totalApartments: 50,
        occupiedApartments: 40,
        vacantApartments: 10,
        activeHouseholds: 38,
        activeResidents: 120,
        activeVehicles: 55,
        totalDue: 0,
        totalCollected: 0,
        totalOutstanding: 0,
        completionRate: 0,
        latestPeriod: null,
        voluntaryTotal: 0,
      },
    });
    vi.spyOn(statsService, 'getStatsByPeriod').mockResolvedValue({ data: { periods: [] } });
    vi.spyOn(statsService, 'getVoluntaryStats').mockResolvedValue({ data: { campaigns: [] } });

    try {
      renderAppAtAuthorityExport({ fullName: 'Kế toán B', role: 'ACCOUNTANT' });

      expect(await screen.findByText('Tổng quan hệ thống BlueMoon')).toBeInTheDocument();
      expect(screen.queryByText('Xuất Dữ liệu Cơ quan chức năng')).not.toBeInTheDocument();
      expect(exportSpy).not.toHaveBeenCalled();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });
});
