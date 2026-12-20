import { createRef } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormField } from '../../components/ui/FormField';
import { Toast } from '../../components/ui/Toast';

afterEach(() => vi.useRealTimers());

describe('FormField', () => {
  it('links the input, hint and validation error and removes stale errors', () => {
    const props = { label: 'Mã hộ', hint: 'Nhập mã trên phiếu', required: true };
    const { rerender } = render(<FormField {...props} error="Mã không hợp lệ" />);
    const field = screen.getByRole('textbox', { name: 'Mã hộ' });
    expect(field).toBeRequired();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription('Nhập mã trên phiếu Mã không hợp lệ');
    rerender(<FormField {...props} />);
    expect(field).not.toHaveAttribute('aria-invalid');
    expect(field).toHaveAccessibleDescription('Nhập mã trên phiếu');
  });

  it('forwards refs and native control props without duplicate ids', () => {
    const ref = createRef();
    render(
      <>
        <FormField as="select" label="Loại phí" ref={ref}>
          <option value="monthly">Hàng tháng</option>
        </FormField>
        <FormField as="textarea" label="Ghi chú" maxLength={100} />
      </>
    );
    expect(ref.current).toBe(screen.getByLabelText('Loại phí'));
    expect(ref.current).toHaveValue('monthly');
    const note = screen.getByLabelText('Ghi chú');
    expect(note).toHaveAttribute('maxlength', '100');
    expect(note.id).not.toBe(ref.current.id);
  });
});

describe('Toast', () => {
  it('preserves errors until dismissed', () => {
    vi.useFakeTimers();
    const dismiss = vi.fn();
    render(<Toast message="Lưu thất bại" tone="error" onDismiss={dismiss} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Lưu thất bại');
    act(() => vi.advanceTimersByTime(10000));
    expect(dismiss).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }));
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it('pauses when focused and clears timers on unmount', () => {
    vi.useFakeTimers();
    const dismiss = vi.fn();
    const { unmount } = render(<Toast message="Đã lưu" tone="success" onDismiss={dismiss} />);
    const button = screen.getByRole('button');
    fireEvent.focus(button);
    act(() => vi.advanceTimersByTime(6000));
    expect(dismiss).not.toHaveBeenCalled();
    fireEvent.blur(button);
    unmount();
    act(() => vi.advanceTimersByTime(6000));
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('does not dismiss a new message using the previous timer', () => {
    vi.useFakeTimers();
    const dismiss = vi.fn();
    const { rerender } = render(<Toast message="A" onDismiss={dismiss} />);
    act(() => vi.advanceTimersByTime(3000));
    rerender(<Toast message="B" onDismiss={dismiss} />);
    act(() => vi.advanceTimersByTime(3000));
    expect(dismiss).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(2000));
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it('resumes auto-dismiss when a hovered toast is removed and shown again', () => {
    vi.useFakeTimers();
    const dismiss = vi.fn();
    const { rerender } = render(<Toast message="A" onDismiss={dismiss} />);
    fireEvent.mouseEnter(screen.getByRole('status'));
    act(() => vi.advanceTimersByTime(6000));
    expect(dismiss).not.toHaveBeenCalled();
    rerender(<Toast message="" onDismiss={dismiss} />);
    rerender(<Toast message="B" onDismiss={dismiss} />);
    act(() => vi.advanceTimersByTime(5000));
    expect(dismiss).toHaveBeenCalledOnce();
  });
});
