import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import * as AuthContext from '../../context/AuthContext';
import { DebtLookupPage } from '../../pages/DebtLookupPage';
import { statsService } from '../../services/statsService';
import { v2Service } from '../../services/v2Service';

const BILLING_PERIODS_PAGE_1 = [
  { id: 'bp-1', code: '2026-11', name: 'Kỳ thu 11/2026', status: 'CLOSED' },
  { id: 'bp-2', code: '2026-12', name: 'Kỳ thu 12/2026', status: 'OPEN' },
];

const BILLING_PERIODS_PAGE_2 = [
  { id: 'bp-3', code: '2027-01', name: 'Tháng 1', status: 'OPEN' },
];

const DEBTORS_LIST = [
  {
    id: 'inv-1',
    invoiceCode: 'INV-202612-601',
    status: 'UNPAID',
    totalAmount: 1500000,
    paidAmount: 0,
    remainingAmount: 1500000,
    dueDate: '2020-01-15T00:00:00.000Z',
    billingPeriod: { id: 'bp-2', code: '2026-12', name: 'Kỳ thu 12/2026' },
    household: {
      id: 'hh-1',
      householdCode: 'HK-601',
      apartment: { id: 'apt-601', code: '601', floor: 6 },
      headResident: { fullName: 'Nguyễn Văn An', phone: '0901234567' },
    },
  },
  {
    id: 'inv-2',
    invoiceCode: 'INV-202612-1202',
    status: 'PARTIAL',
    totalAmount: 2000000,
    paidAmount: 800000,
    remainingAmount: 1200000,
    dueDate: '2099-12-31T00:00:00.000Z',
    billingPeriod: { id: 'bp-2', code: '2026-12', name: 'Kỳ thu 12/2026' },
    household: {
      id: 'hh-2',
      householdCode: 'HK-1202',
      apartment: { id: 'apt-1202', code: '1202', floor: 12 },
      headResident: { fullName: 'Trần Thị Bình', phone: '0909876543' },
    },
  },
];

const DEBTORS_RESPONSE = {
  data: DEBTORS_LIST,
  summary: {
    totalDebtors: 2,
    totalRemainingAmount: 2700000,
    unpaidCount: 1,
    partialCount: 1,
  },
  meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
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
      <DebtLookupPage />
    </MemoryRouter>
  );
}

describe('DebtLookupPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
  });

  it('renders KPI summary totals, debtor rows, overdue badge, and household links', async () => {
    const getDebtorsSpy = vi
      .spyOn(statsService, 'getDebtors')
      .mockResolvedValue(DEBTORS_RESPONSE);

    renderPage();

    expect(screen.getByText('Tra cứu Công nợ')).toBeInTheDocument();
    expect(screen.getByText('Đang tải danh sách công nợ...')).toBeInTheDocument();

    expect(await screen.findByText('INV-202612-601')).toBeInTheDocument();
    expect(screen.getByText('INV-202612-1202')).toBeInTheDocument();

    const summaryRegion = screen.getByLabelText('Tóm tắt công nợ');
    expect(within(summaryRegion).getByText('2')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('2.700.000 đ')).toBeInTheDocument();
    expect(within(summaryRegion).getAllByText('1')).toHaveLength(2);

    const householdLink = screen.getByRole('link', { name: 'HK-601 (P.601)' });
    expect(householdLink).toHaveAttribute('href', '/households/hh-1');
    expect(screen.getByText('Nguyễn Văn An')).toBeInTheDocument();
    expect(screen.getByText('0901234567')).toBeInTheDocument();
    expect(screen.getByText('Quá hạn')).toBeInTheDocument();

    const table = screen.getByRole('table');
    expect(within(table).getByText('Tầng 6')).toBeInTheDocument();
    expect(within(table).getByText('Chưa thu')).toBeInTheDocument();
    expect(within(table).getByText('Thu một phần')).toBeInTheDocument();

    expect(getDebtorsSpy).toHaveBeenCalledWith({
      billingPeriodId: '',
      floor: '',
      status: '',
      search: '',
      page: 1,
      limit: 20,
    });
  });

  it('loads all billing period pages into filter dropdown when totalPages exceeds 1', async () => {
    const periodsSpy = vi
      .spyOn(v2Service, 'getBillingPeriods')
      .mockResolvedValueOnce({
        data: BILLING_PERIODS_PAGE_1,
        meta: { total: 3, page: 1, limit: 100, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: BILLING_PERIODS_PAGE_2,
        meta: { total: 3, page: 2, limit: 100, totalPages: 2 },
      });
    vi.spyOn(statsService, 'getDebtors').mockResolvedValue(DEBTORS_RESPONSE);

    renderPage();

    expect(await screen.findByRole('option', { name: 'Tháng 1 (2027-01)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Kỳ thu 11/2026 (2026-11)' })).toBeInTheDocument();
    expect(periodsSpy).toHaveBeenCalledTimes(2);
    expect(periodsSpy).toHaveBeenNthCalledWith(1, { page: 1, limit: 100 });
    expect(periodsSpy).toHaveBeenNthCalledWith(2, { page: 2, limit: 100 });
  });

  it('applies filters, paginates, computes page-slice summary fallback, and resets filters', async () => {
    const getDebtorsSpy = vi
      .spyOn(statsService, 'getDebtors')
      .mockImplementation((params) => {
        if (
          params.billingPeriodId === 'bp-2' &&
          params.floor === '6' &&
          params.status === 'UNPAID' &&
          params.search === '601' &&
          params.page === 2
        ) {
          return Promise.resolve({
            data: [DEBTORS_LIST[0]],
            meta: { total: 25, page: 2, limit: 20, totalPages: 2 },
          });
        }
        if (
          params.billingPeriodId === 'bp-2' &&
          params.floor === '6' &&
          params.status === 'UNPAID' &&
          params.search === '601' &&
          params.page === 1
        ) {
          return Promise.resolve({
            data: [DEBTORS_LIST[0]],
            meta: { total: 25, page: 1, limit: 20, totalPages: 2 },
          });
        }
        return Promise.resolve(DEBTORS_RESPONSE);
      });

    renderPage();
    expect(await screen.findByText('INV-202612-601')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Tìm công nợ'), { target: { value: '601' } });
    fireEvent.change(screen.getByLabelText('Lọc theo kỳ thu'), { target: { value: 'bp-2' } });
    fireEvent.change(screen.getByLabelText('Lọc theo tầng'), { target: { value: '6' } });
    fireEvent.change(screen.getByLabelText('Lọc trạng thái công nợ'), {
      target: { value: 'UNPAID' },
    });

    await waitFor(() =>
      expect(getDebtorsSpy).toHaveBeenLastCalledWith({
        billingPeriodId: 'bp-2',
        floor: '6',
        status: 'UNPAID',
        search: '601',
        page: 1,
        limit: 20,
      })
    );

    const summaryRegion = screen.getByLabelText('Tóm tắt công nợ');
    expect(await within(summaryRegion).findByText('25')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('1.500.000 đ')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('Tổng trên trang hiện tại (1/25)')).toBeInTheDocument();
    expect(screen.getByText('Trang 1 / 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sau' }));
    await waitFor(() =>
      expect(getDebtorsSpy).toHaveBeenLastCalledWith({
        billingPeriodId: 'bp-2',
        floor: '6',
        status: 'UNPAID',
        search: '601',
        page: 2,
        limit: 20,
      })
    );
    expect(await screen.findByText('Trang 2 / 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Đặt lại/i }));
    await waitFor(() =>
      expect(getDebtorsSpy).toHaveBeenLastCalledWith({
        billingPeriodId: '',
        floor: '',
        status: '',
        search: '',
        page: 1,
        limit: 20,
      })
    );
    expect(await screen.findByText('INV-202612-1202')).toBeInTheDocument();
  });

  it('ignores stale out-of-order search responses', async () => {
    const firstSearchDeferred = createDeferred();
    const secondSearchDeferred = createDeferred();

    vi.spyOn(statsService, 'getDebtors').mockImplementation(({ search }) => {
      if (search === 'An') return firstSearchDeferred.promise;
      if (search === 'Bình') return secondSearchDeferred.promise;
      return Promise.resolve(DEBTORS_RESPONSE);
    });

    renderPage();
    expect(await screen.findByText('INV-202612-601')).toBeInTheDocument();

    const searchInput = screen.getByLabelText('Tìm công nợ');
    fireEvent.change(searchInput, { target: { value: 'An' } });
    fireEvent.change(searchInput, { target: { value: 'Bình' } });

    secondSearchDeferred.resolve({
      data: [DEBTORS_LIST[1]],
      summary: {
        totalDebtors: 1,
        totalRemainingAmount: 1200000,
        unpaidCount: 0,
        partialCount: 1,
      },
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    expect(await screen.findByText('INV-202612-1202')).toBeInTheDocument();
    expect(screen.queryByText('INV-202612-601')).not.toBeInTheDocument();

    // Resolve stale response for 'An' after newer 'Bình' response already landed
    firstSearchDeferred.resolve({
      data: [DEBTORS_LIST[0]],
      summary: {
        totalDebtors: 1,
        totalRemainingAmount: 1500000,
        unpaidCount: 1,
        partialCount: 0,
      },
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    await waitFor(() => {
      expect(screen.getByText('INV-202612-1202')).toBeInTheDocument();
      expect(screen.queryByText('INV-202612-601')).not.toBeInTheDocument();
    });
  });

  it('keeps initial error distinct from genuine zero debt and retries cleanly', async () => {
    const getDebtorsSpy = vi
      .spyOn(statsService, 'getDebtors')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi máy chủ khi tải công nợ' } } },
      })
      .mockResolvedValueOnce({
        data: [],
        summary: {
          totalDebtors: 0,
          totalRemainingAmount: 0,
          unpaidCount: 0,
          partialCount: 0,
        },
        meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
      });

    renderPage();

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi máy chủ khi tải công nợ')).toBeInTheDocument();
    expect(
      screen.getByText('Không thể hiển thị dữ liệu công nợ do lỗi kết nối. Vui lòng thử lại.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Không có hóa đơn công nợ nào phù hợp bộ lọc.')).not.toBeInTheDocument();

    const summaryRegion = screen.getByLabelText('Tóm tắt công nợ');
    expect(within(summaryRegion).getAllByText('—')).toHaveLength(4);
    expect(within(summaryRegion).queryByText('0 đ')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(
      await screen.findByText('Không có hóa đơn công nợ nào phù hợp bộ lọc.')
    ).toBeInTheDocument();
    expect(within(summaryRegion).getByText('0 đ')).toBeInTheDocument();
    expect(within(summaryRegion).getAllByText('0')).toHaveLength(3);
    expect(getDebtorsSpy).toHaveBeenCalledTimes(2);
  });

  it('hides previous filter summary totals while a new filter request is pending', async () => {
    const floor8Deferred = createDeferred();

    vi.spyOn(statsService, 'getDebtors').mockImplementation((params) => {
      if (params.floor === '8') {
        return floor8Deferred.promise;
      }
      return Promise.resolve({
        data: [
          {
            ...DEBTORS_LIST[0],
            totalAmount: 500000,
            paidAmount: 0,
            remainingAmount: 500000,
          },
        ],
        summary: {
          totalDebtors: 1,
          totalRemainingAmount: 500000,
          unpaidCount: 1,
          partialCount: 0,
        },
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
    });

    renderPage();

    const summaryRegion = screen.getByLabelText('Tóm tắt công nợ');
    expect(await within(summaryRegion).findByText('500.000 đ')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Lọc theo tầng'), { target: { value: '8' } });

    expect(screen.getByText('Đang tải danh sách công nợ...')).toBeInTheDocument();
    expect(within(summaryRegion).queryByText('500.000 đ')).not.toBeInTheDocument();
    expect(within(summaryRegion).getAllByText('—')).toHaveLength(4);

    floor8Deferred.resolve({
      data: [],
      summary: {
        totalDebtors: 0,
        totalRemainingAmount: 0,
        unpaidCount: 0,
        partialCount: 0,
      },
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    expect(await within(summaryRegion).findByText('0 đ')).toBeInTheDocument();
    expect(within(summaryRegion).getAllByText('0')).toHaveLength(3);
  });

  it('recomputes overdue badge after Vietnam midnight when clicking Làm mới', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      now: new Date('2026-12-21T16:59:00.000Z'), // 23:59 VN on 2026-12-21
    });

    try {
      const getDebtorsSpy = vi.spyOn(statsService, 'getDebtors').mockResolvedValue({
        data: [
          {
            ...DEBTORS_LIST[0],
            dueDate: '2026-12-21T00:00:00.000Z',
          },
        ],
        summary: {
          totalDebtors: 1,
          totalRemainingAmount: 1500000,
          unpaidCount: 1,
          partialCount: 0,
        },
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });

      renderPage();

      expect(await screen.findByText('INV-202612-601')).toBeInTheDocument();
      expect(screen.queryByText('Quá hạn')).not.toBeInTheDocument();

      vi.setSystemTime(new Date('2026-12-21T17:01:00.000Z')); // 00:01 VN on 2026-12-22
      fireEvent.click(screen.getByRole('button', { name: 'Làm mới' }));

      await waitFor(() => {
        expect(getDebtorsSpy).toHaveBeenCalledTimes(2);
      });
      expect(await screen.findByText('Quá hạn')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows billing period load error separately and recovers on Làm mới without reloading page', async () => {
    const periodsSpy = vi
      .spyOn(v2Service, 'getBillingPeriods')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi tải kỳ thu' } } },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'bp-recover', code: '2026-12', name: 'Kỳ phục hồi 12/2026' }],
        meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
      });
    const getDebtorsSpy = vi
      .spyOn(statsService, 'getDebtors')
      .mockResolvedValue(DEBTORS_RESPONSE);

    renderPage();

    expect(await screen.findByText('INV-202612-601')).toBeInTheDocument();
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi tải kỳ thu')).toBeInTheDocument();
    expect(periodsSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Làm mới' }));

    const recoveredOption = await screen.findByRole('option', {
      name: 'Kỳ phục hồi 12/2026 (2026-12)',
    });
    expect(recoveredOption).toBeInTheDocument();
    expect(periodsSpy).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Lọc theo kỳ thu'), {
      target: { value: 'bp-recover' },
    });

    await waitFor(() => {
      expect(getDebtorsSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ billingPeriodId: 'bp-recover', page: 1 })
      );
    });
  });
});

describe('App route permissions for /debt-lookup', () => {
  const renderAppAtDebtLookup = (user) => {
    vi.spyOn(AuthContext, 'AuthProvider').mockImplementation(({ children }) => children);
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user,
      sessionStatus: 'authenticated',
      login: vi.fn(),
      logout: vi.fn(),
      retrySession: vi.fn(),
    });
    window.history.pushState({}, '', '/debt-lookup');
    return render(<App />);
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
  });

  it('allows STAFF and ACCOUNTANT to access /debt-lookup via App router', async () => {
    const getDebtorsSpy = vi
      .spyOn(statsService, 'getDebtors')
      .mockResolvedValue(DEBTORS_RESPONSE);

    try {
      const { unmount } = renderAppAtDebtLookup({ fullName: 'Cán bộ A', role: 'STAFF' });
      expect(await screen.findByText('Tra cứu Công nợ')).toBeInTheDocument();
      expect(await screen.findByText('INV-202612-601')).toBeInTheDocument();
      unmount();

      renderAppAtDebtLookup({ fullName: 'Kế toán B', role: 'ACCOUNTANT' });
      expect(await screen.findByText('Tra cứu Công nợ')).toBeInTheDocument();
      expect(await screen.findByText('INV-202612-1202')).toBeInTheDocument();
      expect(getDebtorsSpy).toHaveBeenCalledTimes(2);
    } finally {
      window.history.pushState({}, '', '/');
    }
  });
});
