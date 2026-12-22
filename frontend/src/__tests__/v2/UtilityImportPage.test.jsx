import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import * as AuthContext from '../../context/AuthContext';
import { UtilityImportPage } from '../../pages/UtilityImportPage';
import { statsService } from '../../services/statsService';
import { v2Service } from '../../services/v2Service';

const BILLING_PERIODS_PAGE_1 = [
  {
    id: 'bp-closed',
    code: '2026-11',
    name: 'Kỳ thu 11/2026',
    status: 'CLOSED',
    dueDate: '2026-11-30T00:00:00.000Z',
    _count: { utilityBills: 12 },
  },
  {
    id: 'bp-open',
    code: '2026-12',
    name: 'Kỳ thu 12/2026',
    status: 'OPEN',
    dueDate: '2026-12-31T00:00:00.000Z',
    _count: { utilityBills: 0 },
  },
];

const BILLING_PERIODS_PAGE_2 = [
  {
    id: 'bp-next',
    code: '2027-01',
    name: 'Tháng 1',
    status: 'OPEN',
    dueDate: '2027-01-31T00:00:00.000Z',
    _count: { utilityBills: 0 },
  },
];

const PREVIEW_WITH_ERRORS = {
  data: {
    billingPeriod: { id: 'bp-open', code: '2026-12', name: 'Kỳ thu 12/2026', status: 'OPEN' },
    totalRows: 3,
    validCount: 1,
    errorCount: 2,
    rows: [
      {
        rowNumber: 2,
        apartmentCode: '601',
        household: { householdCode: 'HK-601' },
        utilityType: 'ELECTRICITY',
        oldIndex: 100,
        newIndex: 250,
        amount: 450000,
        isValid: true,
        duplicate: false,
        errors: [],
      },
      {
        rowNumber: 3,
        apartmentCode: '999',
        household: null,
        utilityType: 'WATER',
        oldIndex: 50,
        newIndex: 40,
        amount: 120000,
        isValid: false,
        duplicate: false,
        errors: ['Không tìm thấy căn hộ 999', 'Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ'],
      },
      {
        rowNumber: 4,
        apartmentCode: '602',
        household: { householdCode: 'HK-602' },
        utilityType: 'INTERNET',
        oldIndex: null,
        newIndex: null,
        amount: 220000,
        isValid: false,
        duplicate: true,
        errors: ['Đã tồn tại bản ghi INTERNET cho căn hộ 602 trong kỳ này'],
      },
    ],
    validRows: [
      {
        rowNumber: 2,
        apartmentCode: '601',
        utilityType: 'ELECTRICITY',
        oldIndex: 100,
        newIndex: 250,
        amount: 450000,
      },
    ],
    errors: [
      {
        rowNumber: 3,
        apartmentCode: '999',
        utilityType: 'WATER',
        messages: ['Không tìm thấy căn hộ 999', 'Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ'],
      },
      {
        rowNumber: 4,
        apartmentCode: '602',
        utilityType: 'INTERNET',
        messages: ['Đã tồn tại bản ghi INTERNET cho căn hộ 602 trong kỳ này'],
      },
    ],
  },
};

const PREVIEW_DUPLICATE_ONLY = {
  data: {
    billingPeriod: { id: 'bp-open', code: '2026-12', name: 'Kỳ thu 12/2026', status: 'OPEN' },
    totalRows: 2,
    validCount: 1,
    errorCount: 1,
    rows: [
      {
        rowNumber: 2,
        apartmentCode: '601',
        household: { householdCode: 'HK-601' },
        utilityType: 'ELECTRICITY',
        oldIndex: 100,
        newIndex: 220,
        amount: 360000,
        isValid: true,
        duplicate: false,
        errors: [],
      },
      {
        rowNumber: 3,
        apartmentCode: '602',
        household: { householdCode: 'HK-602' },
        utilityType: 'WATER',
        oldIndex: 10,
        newIndex: 25,
        amount: 150000,
        isValid: false,
        duplicate: true,
        errors: ['Đã tồn tại bản ghi WATER cho căn hộ 602 trong kỳ này'],
      },
    ],
    validRows: [
      {
        rowNumber: 2,
        apartmentCode: '601',
        utilityType: 'ELECTRICITY',
        oldIndex: 100,
        newIndex: 220,
        amount: 360000,
      },
    ],
    errors: [
      {
        rowNumber: 3,
        apartmentCode: '602',
        utilityType: 'WATER',
        messages: ['Đã tồn tại bản ghi WATER cho căn hộ 602 trong kỳ này'],
      },
    ],
  },
};

const PREVIEW_ALL_VALID = {
  data: {
    billingPeriod: { id: 'bp-open', code: '2026-12', name: 'Kỳ thu 12/2026', status: 'OPEN' },
    totalRows: 2,
    validCount: 2,
    errorCount: 0,
    rows: [
      {
        rowNumber: 2,
        apartmentCode: '601',
        household: { householdCode: 'HK-601' },
        utilityType: 'ELECTRICITY',
        oldIndex: 100,
        newIndex: 220,
        amount: 360000,
        isValid: true,
        duplicate: false,
        errors: [],
      },
      {
        rowNumber: 3,
        apartmentCode: '601',
        household: { householdCode: 'HK-601' },
        utilityType: 'WATER',
        oldIndex: 20,
        newIndex: 32,
        amount: 140000,
        isValid: true,
        duplicate: false,
        errors: [],
      },
    ],
    validRows: [
      {
        rowNumber: 2,
        apartmentCode: '601',
        utilityType: 'ELECTRICITY',
        oldIndex: 100,
        newIndex: 220,
        amount: 360000,
      },
      {
        rowNumber: 3,
        apartmentCode: '601',
        utilityType: 'WATER',
        oldIndex: 20,
        newIndex: 32,
        amount: 140000,
      },
    ],
    errors: [],
  },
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
      <UtilityImportPage />
    </MemoryRouter>
  );
}

describe('UtilityImportPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
  });

  it('loads paginated billing periods, selects first OPEN period, and supports error retry', async () => {
    const periodsSpy = vi
      .spyOn(v2Service, 'getBillingPeriods')
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Lỗi tải danh sách kỳ thu.' } } },
      })
      .mockResolvedValueOnce({
        data: BILLING_PERIODS_PAGE_1,
        meta: { total: 3, page: 1, limit: 100, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: BILLING_PERIODS_PAGE_2,
        meta: { total: 3, page: 2, limit: 100, totalPages: 2 },
      });

    renderPage();

    expect(screen.getByText('Import Thu hộ Điện - Nước - Internet')).toBeInTheDocument();
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Lỗi tải danh sách kỳ thu.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(
      await screen.findByRole('option', { name: 'Tháng 1 (2027-01)' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Kỳ thu tháng áp dụng')).toHaveValue('bp-open');
    expect(periodsSpy).toHaveBeenCalledTimes(3);
  });

  it('downloads xlsx and csv templates and handles Blob error responses', async () => {
    const errorPayload = JSON.stringify({ error: { message: 'Không thể tạo file mẫu.' } });
    const errorBlob = new Blob([errorPayload], { type: 'application/json' });
    errorBlob.text = async () => errorPayload;

    const downloadSpy = vi
      .spyOn(v2Service, 'downloadUtilityTemplate')
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce({ response: { data: errorBlob } });

    renderPage();
    expect(
      await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tải mẫu Excel/i }));
    await waitFor(() => expect(downloadSpy).toHaveBeenCalledWith('xlsx'));
    expect(
      await screen.findByText('Đã tải xuống file mẫu bảng kê thu hộ định dạng Excel (.xlsx).')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tải mẫu CSV/i }));
    await waitFor(() => expect(downloadSpy).toHaveBeenCalledWith('csv'));
    expect(
      await screen.findByText('Đã tải xuống file mẫu bảng kê thu hộ định dạng CSV (.csv).')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tải mẫu Excel/i }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Không thể tạo file mẫu.')).toBeInTheDocument();
  });

  it('validates file extension, empty file, and 5MB size limit before previewing', async () => {
    renderPage();
    await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' });

    const fileInput = screen.getByLabelText('Chọn file bảng kê thu hộ');
    const previewBtn = screen.getByRole('button', { name: /Kiểm tra & Xem trước/i });
    expect(previewBtn).toBeDisabled();

    const badFile = new File(['abc'], 'wrong.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(
      screen.getByText('Định dạng file không được hỗ trợ. Vui lòng chọn file .xlsx hoặc .csv.')
    ).toBeInTheDocument();
    expect(previewBtn).toBeDisabled();

    const emptyFile = new File([], 'empty.csv', { type: 'text/csv' });
    fireEvent.change(fileInput, { target: { files: [emptyFile] } });
    expect(
      screen.getByText('File tải lên đang trống (0 B). Vui lòng kiểm tra lại.')
    ).toBeInTheDocument();

    const hugeFile = new File(['x'], 'huge.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    Object.defineProperty(hugeFile, 'size', { value: 6 * 1024 * 1024 });
    fireEvent.change(fileInput, { target: { files: [hugeFile] } });
    expect(screen.getByText('Kích thước file vượt quá giới hạn tối đa 5 MB.')).toBeInTheDocument();

    const validFile = new File(['col1,col2'], 'utilities-2026-12.csv', { type: 'text/csv' });
    fireEvent.change(fileInput, { target: { files: [validFile] } });
    expect(screen.getByText('utilities-2026-12.csv')).toBeInTheDocument();
    expect(previewBtn).not.toBeDisabled();
  });

  it('previews file with row-by-row error table and keeps commit disabled when blocking errors exist', async () => {
    const previewSpy = vi
      .spyOn(v2Service, 'previewUtilityImport')
      .mockResolvedValue(PREVIEW_WITH_ERRORS);

    renderPage();
    await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' });

    const validFile = new File(['data'], 'utilities.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(screen.getByLabelText('Chọn file bảng kê thu hộ'), {
      target: { files: [validFile] },
    });

    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra & Xem trước/i }));

    await waitFor(() => expect(previewSpy).toHaveBeenCalledTimes(1));
    const formDataArg = previewSpy.mock.calls[0][0];
    expect(formDataArg).toBeInstanceOf(FormData);
    expect(formDataArg.get('billingPeriodId')).toBe('bp-open');
    expect(formDataArg.get('file')).toBe(validFile);

    const previewSection = await screen.findByLabelText('Kết quả kiểm tra xem trước');
    expect(within(previewSection).getByText('Chi tiết lỗi kiểm tra từng dòng (2)')).toBeInTheDocument();
    expect(within(previewSection).getByText('Không tìm thấy căn hộ 999')).toBeInTheDocument();
    expect(
      within(previewSection).getByText('Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ')
    ).toBeInTheDocument();
    expect(within(previewSection).getAllByText('450.000 đ')).toHaveLength(2);

    const commitBtn = within(previewSection).getByRole('button', {
      name: /Xác nhận phát hành thu hộ/i,
    });
    expect(commitBtn).toBeDisabled();
  });

  it('allows skipping duplicate-only rows and commits valid rows with confirmation modal and double-submit guard', async () => {
    vi.spyOn(v2Service, 'previewUtilityImport').mockResolvedValue(PREVIEW_DUPLICATE_ONLY);
    const commitDeferred = createDeferred();
    const commitSpy = vi
      .spyOn(v2Service, 'commitUtilityImport')
      .mockImplementation(() => commitDeferred.promise);

    renderPage();
    await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' });

    const file = new File(['data'], 'dup-check.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('Chọn file bảng kê thu hộ'), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra & Xem trước/i }));

    const skipCheckbox = await screen.findByRole('checkbox', {
      name: /Bỏ qua 1 dòng trùng lặp khi phát hành/i,
    });
    const commitOpenBtn = screen.getByRole('button', { name: /Xác nhận phát hành thu hộ/i });
    expect(commitOpenBtn).toBeDisabled();

    fireEvent.click(skipCheckbox);
    expect(commitOpenBtn).not.toBeDisabled();

    fireEvent.click(commitOpenBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Xác nhận phát hành bảng kê thu hộ')).toBeInTheDocument();

    const confirmBtn = within(dialog).getByRole('button', { name: 'Xác nhận phát hành' });
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    await waitFor(() => expect(commitSpy).toHaveBeenCalledTimes(1));
    expect(commitSpy).toHaveBeenCalledWith({
      billingPeriodId: 'bp-open',
      skipDuplicates: true,
      rows: [
        {
          rowNumber: 2,
          apartmentCode: '601',
          utilityType: 'ELECTRICITY',
          oldIndex: 100,
          newIndex: 220,
          amount: 360000,
        },
        {
          rowNumber: 3,
          apartmentCode: '602',
          utilityType: 'WATER',
          oldIndex: 10,
          newIndex: 25,
          amount: 150000,
        },
      ],
    });

    expect(within(dialog).getByRole('button', { name: 'Đang phát hành...' })).toBeDisabled();

    commitDeferred.resolve({
      data: {
        billingPeriod: { id: 'bp-open', code: '2026-12', name: 'Kỳ thu 12/2026' },
        committedCount: 1,
        skippedDuplicates: 1,
        affectedInvoices: 1,
        totalUtilityAmount: 360000,
      },
    });

    const resultStatus = await screen.findByRole('status', {
      name: 'Kết quả phát hành bảng kê thu hộ',
    });
    expect(within(resultStatus).getByText('Phát hành bảng kê thu hộ thành công')).toBeInTheDocument();
    expect(within(resultStatus).getByText('360.000 đ')).toBeInTheDocument();
    expect(within(resultStatus).getByRole('link', { name: 'Xem đối soát thu hộ' })).toHaveAttribute(
      'href',
      '/utilities/reconciliation'
    );
  });

  it('prevents commit on CLOSED billing period and displays commit error inside confirmation modal', async () => {
    vi.spyOn(v2Service, 'previewUtilityImport').mockResolvedValue(PREVIEW_ALL_VALID);
    vi.spyOn(v2Service, 'commitUtilityImport').mockRejectedValueOnce({
      response: { data: { error: { message: 'Kỳ thu đã chốt sổ không thể phát hành.' } } },
    });

    renderPage();
    await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' });

    const file = new File(['data'], 'valid.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(screen.getByLabelText('Chọn file bảng kê thu hộ'), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra & Xem trước/i }));

    const commitOpenBtn = await screen.findByRole('button', { name: /Xác nhận phát hành thu hộ/i });
    expect(commitOpenBtn).not.toBeDisabled();
    fireEvent.click(commitOpenBtn);

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận phát hành' }));

    const modalAlert = await within(dialog).findByRole('alert');
    expect(
      within(modalAlert).getByText('Kỳ thu đã chốt sổ không thể phát hành.')
    ).toBeInTheDocument();

    // Switching to CLOSED period clears preview and shows lock warning
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    fireEvent.change(screen.getByLabelText('Kỳ thu tháng áp dụng'), {
      target: { value: 'bp-closed' },
    });

    expect(
      screen.getByText(/Kỳ thu này đã chốt sổ\. Bạn vẫn có thể xem trước/i)
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Kết quả kiểm tra xem trước')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra & Xem trước/i }));
    const closedPreviewCommitBtn = await screen.findByRole('button', {
      name: /Xác nhận phát hành thu hộ/i,
    });
    expect(closedPreviewCommitBtn).toBeDisabled();
  });

  it('resets previewing state and ignores stale response when period or file changes mid-flight', async () => {
    const stalePeriodDeferred = createDeferred();
    const secondPeriodDeferred = createDeferred();
    const staleFileDeferred = createDeferred();
    const secondFileDeferred = createDeferred();
    const previewSpy = vi
      .spyOn(v2Service, 'previewUtilityImport')
      .mockImplementationOnce(() => stalePeriodDeferred.promise)
      .mockImplementationOnce(() => secondPeriodDeferred.promise)
      .mockImplementationOnce(() => staleFileDeferred.promise)
      .mockImplementationOnce(() => secondFileDeferred.promise);

    renderPage();
    await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' });

    const fileInput = screen.getByLabelText('Chọn file bảng kê thu hộ');
    const fileA = new File(['data-a'], 'file-a.csv', { type: 'text/csv' });
    const fileB = new File(['data-b'], 'file-b.csv', { type: 'text/csv' });

    // Case 1: Change period while first preview is in flight
    fireEvent.change(fileInput, { target: { files: [fileA] } });
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra & Xem trước/i }));
    expect(screen.getByRole('button', { name: /Đang kiểm tra dữ liệu/i })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Kỳ thu tháng áp dụng'), {
      target: { value: 'bp-closed' },
    });

    const previewBtnAfterPeriodChange = screen.getByRole('button', {
      name: /Kiểm tra & Xem trước/i,
    });
    expect(previewBtnAfterPeriodChange).not.toBeDisabled();

    stalePeriodDeferred.resolve(PREVIEW_ALL_VALID);
    await waitFor(() => {
      expect(screen.queryByLabelText('Kết quả kiểm tra xem trước')).not.toBeInTheDocument();
    });

    // Clicking preview again sends the newly selected period
    fireEvent.click(previewBtnAfterPeriodChange);
    await waitFor(() => expect(previewSpy).toHaveBeenCalledTimes(2));
    expect(previewSpy.mock.calls[1][0].get('billingPeriodId')).toBe('bp-closed');
    expect(previewSpy.mock.calls[1][0].get('file')).toBe(fileA);
    secondPeriodDeferred.resolve({
      data: {
        ...PREVIEW_ALL_VALID.data,
        billingPeriod: { id: 'bp-closed', code: '2026-11', name: 'Kỳ thu 11/2026', status: 'CLOSED' },
      },
    });
    await screen.findByLabelText('Kết quả kiểm tra xem trước');

    // Case 2: Change file while a new preview is in flight
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra & Xem trước/i }));
    expect(screen.getByRole('button', { name: /Đang kiểm tra dữ liệu/i })).toBeDisabled();

    fireEvent.change(fileInput, { target: { files: [fileB] } });

    const previewBtnAfterFileChange = screen.getByRole('button', {
      name: /Kiểm tra & Xem trước/i,
    });
    expect(previewBtnAfterFileChange).not.toBeDisabled();

    // Start new preview for fileB, then resolve stale fileA request -> button must stay loading
    fireEvent.click(previewBtnAfterFileChange);
    await waitFor(() => expect(previewSpy).toHaveBeenCalledTimes(4));
    expect(previewSpy.mock.calls[3][0].get('file')).toBe(fileB);

    staleFileDeferred.resolve(PREVIEW_ALL_VALID);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Đang kiểm tra dữ liệu/i })).toBeDisabled();
    });
    expect(screen.queryByLabelText('Kết quả kiểm tra xem trước')).not.toBeInTheDocument();

    secondFileDeferred.resolve(PREVIEW_ALL_VALID);
    expect(await screen.findByLabelText('Kết quả kiểm tra xem trước')).toBeInTheDocument();
  });

  it('invalidates previous preview and prevents commit while re-previewing', async () => {
    const secondPreviewDeferred = createDeferred();
    const previewSpy = vi
      .spyOn(v2Service, 'previewUtilityImport')
      .mockResolvedValueOnce({
        data: {
          billingPeriod: { id: 'bp-open', code: '2026-12', name: 'Kỳ thu 12/2026', status: 'OPEN' },
          totalRows: 1,
          validCount: 1,
          errorCount: 0,
          rows: [
            {
              rowNumber: 2,
              apartmentCode: '601',
              household: { householdCode: 'HK-601' },
              utilityType: 'WATER',
              oldIndex: 10,
              newIndex: 25,
              amount: 150000,
              isValid: true,
              duplicate: false,
              errors: [],
            },
          ],
          validRows: [
            {
              rowNumber: 2,
              apartmentCode: '601',
              utilityType: 'WATER',
              oldIndex: 10,
              newIndex: 25,
              amount: 150000,
            },
          ],
          errors: [],
        },
      })
      .mockImplementationOnce(() => secondPreviewDeferred.promise);
    const commitSpy = vi.spyOn(v2Service, 'commitUtilityImport');

    renderPage();
    await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' });

    const file = new File(['data'], 'repreview.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('Chọn file bảng kê thu hộ'), {
      target: { files: [file] },
    });

    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra & Xem trước/i }));
    const commitOpenBtn = await screen.findByRole('button', {
      name: /Xác nhận phát hành thu hộ/i,
    });
    expect(commitOpenBtn).not.toBeDisabled();

    // Start re-preview and keep second request pending
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra & Xem trước/i }));
    await waitFor(() => expect(previewSpy).toHaveBeenCalledTimes(2));

    expect(screen.queryByRole('button', { name: /Xác nhận phát hành thu hộ/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(commitSpy).not.toHaveBeenCalled();

    // Once new preview resolves with valid data, commit is enabled again
    secondPreviewDeferred.resolve(PREVIEW_ALL_VALID);
    const nextCommitBtn = await screen.findByRole('button', {
      name: /Xác nhận phát hành thu hộ/i,
    });
    expect(nextCommitBtn).not.toBeDisabled();
  });

  it('syncs OPEN to CLOSED period status from preview response and blocks commit', async () => {
    vi.spyOn(v2Service, 'previewUtilityImport').mockResolvedValueOnce({
      data: {
        ...PREVIEW_ALL_VALID.data,
        billingPeriod: {
          id: 'bp-open',
          code: '2026-12',
          name: 'Kỳ thu 12/2026',
          status: 'CLOSED',
          dueDate: '2026-12-31T00:00:00.000Z',
        },
      },
    });
    const commitSpy = vi.spyOn(v2Service, 'commitUtilityImport');

    renderPage();
    await screen.findByRole('option', { name: 'Kỳ thu 12/2026 (2026-12)' });
    expect(screen.getByText('Đang mở thu')).toBeInTheDocument();

    const file = new File(['data'], 'closed-after-load.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('Chọn file bảng kê thu hộ'), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra & Xem trước/i }));

    await screen.findByLabelText('Kết quả kiểm tra xem trước');
    expect(screen.getByText('Đã chốt sổ')).toBeInTheDocument();
    expect(screen.queryByText('Đang mở thu')).not.toBeInTheDocument();
    expect(
      screen.getByText(/Kỳ thu này đã chốt sổ\. Bạn vẫn có thể xem trước/i)
    ).toBeInTheDocument();

    const previewBtn = screen.getByRole('button', { name: /Kiểm tra & Xem trước/i });
    expect(previewBtn).not.toBeDisabled();

    const commitBtn = screen.getByRole('button', { name: /Xác nhận phát hành thu hộ/i });
    expect(commitBtn).toBeDisabled();
    fireEvent.click(commitBtn);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(commitSpy).not.toHaveBeenCalled();
  });
});

describe('App route permissions for /utilities/import', () => {
  const renderAppAtUtilityImport = (user) => {
    vi.spyOn(AuthContext, 'AuthProvider').mockImplementation(({ children }) => children);
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user,
      sessionStatus: 'authenticated',
      login: vi.fn(),
      logout: vi.fn(),
      retrySession: vi.fn(),
    });
    window.history.pushState({}, '', '/utilities/import');
    return render(<App />);
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('allows ACCOUNTANT to access /utilities/import via App router', async () => {
    vi.spyOn(v2Service, 'getBillingPeriods').mockResolvedValue({
      data: BILLING_PERIODS_PAGE_1,
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });

    try {
      renderAppAtUtilityImport({ fullName: 'Kế toán A', role: 'ACCOUNTANT' });

      expect(await screen.findByText('Import Thu hộ Điện - Nước - Internet')).toBeInTheDocument();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });

  it('redirects STAFF away from /utilities/import to Dashboard', async () => {
    const periodsSpy = vi.spyOn(v2Service, 'getBillingPeriods');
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
      renderAppAtUtilityImport({ fullName: 'Cán bộ B', role: 'STAFF' });

      expect(await screen.findByText('Tổng quan hệ thống BlueMoon')).toBeInTheDocument();
      expect(screen.queryByText('Import Thu hộ Điện - Nước - Internet')).not.toBeInTheDocument();
      expect(periodsSpy).not.toHaveBeenCalled();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });
});
