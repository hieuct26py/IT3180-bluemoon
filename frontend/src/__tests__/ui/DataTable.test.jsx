import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DataTable } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';

const rows = [
  { id: 'p1', name: 'Phí quản lý', amount: 0, status: 'Đã thu' },
  { id: 'p2', name: 'Phí gửi xe', amount: 80000, status: 'Chưa thu' },
  { id: 'p3', name: 'Quỹ từ thiện', amount: null, status: 'Đã thu' },
];
const columns = [
  { key: 'name', label: 'Khoản thu' },
  { key: 'amount', label: 'Số tiền', align: 'right', searchable: false },
  { key: 'status', label: 'Trạng thái', render: (row) => <StatusBadge>{row.status}</StatusBadge> },
];
const props = { caption: 'Bảng kê', columns, rows, pageSize: 2 };
const button = (name) => screen.getByRole('button', { name });

describe('DataTable', () => {
  it('labels the table, renders custom badges and preserves zero amounts', () => {
    render(<DataTable {...props} />);
    expect(screen.getByRole('table', { name: 'Bảng kê' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Số tiền' })).toHaveAttribute('scope', 'col');
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('Chưa thu')).toBeInTheDocument();
  });

  it('pages locally and does not leave the user on a removed page', () => {
    const { rerender } = render(<DataTable {...props} />);
    expect(button('Trước')).toBeDisabled();
    fireEvent.click(button('Sau'));
    expect(screen.getByText('Quỹ từ thiện')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(button('Sau')).toBeDisabled();
    rerender(<DataTable {...props} rows={rows.slice(0, 2)} />);
    expect(screen.getByText('Phí quản lý')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('resets the page on search and clears an unmatched query', () => {
    render(<DataTable {...props} />);
    fireEvent.click(button('Sau'));
    const search = screen.getByRole('searchbox', { name: 'Tìm kiếm' });
    fireEvent.change(search, { target: { value: '  GỬI XE ' } });
    expect(screen.getByText('Phí gửi xe')).toBeInTheDocument();
    expect(screen.queryByText('Phí quản lý')).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: '80000' } });
    expect(screen.getByText('Không tìm thấy kết quả')).toBeInTheDocument();
    fireEvent.click(button('Xóa tìm kiếm'));
    expect(search).toHaveValue('');
    expect(screen.getByText('Trang 1 / 2')).toBeInTheDocument();
  });

  it('forwards server queries without filtering or slicing the current page again', () => {
    const onChange = vi.fn();
    const serverQuery = { search: 'HK101', page: 3, totalPages: 6, onChange };
    render(<DataTable {...props} serverQuery={serverQuery} />);
    expect(screen.getByText('Quỹ từ thiện')).toBeInTheDocument();
    fireEvent.click(button('Trước'));
    expect(onChange).toHaveBeenCalledWith({ search: 'HK101', page: 2 });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'HK102' } });
    expect(onChange).toHaveBeenLastCalledWith({ search: 'HK102', page: 1 });
  });

  it('hides stale rows and blocks paging while the next page loads', () => {
    render(<DataTable {...props} loading />);
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải');
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('Phí quản lý')).not.toBeInTheDocument();
    expect(button('Sau')).toBeDisabled();
  });

  it('separates a retryable error from an empty result', () => {
    const retry = vi.fn();
    const { rerender } = render(<DataTable {...props} error="Mất kết nối" onRetry={retry} />);
    fireEvent.click(button('Thử lại'));
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.getByRole('alert')).toHaveTextContent('Mất kết nối');
    rerender(
      <DataTable {...props} rows={[]} emptyState={<EmptyState title="Chưa có khoản thu" />} />
    );
    expect(screen.getByText('Chưa có khoản thu')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
