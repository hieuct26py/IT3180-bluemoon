import { StrictMode, useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

// jsdom has HTMLDialogElement but does not implement the native modal methods.
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
});

function Example({ onConfirm }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Khóa</button>
      <ConfirmDialog
        isOpen={open}
        title="Khóa tài khoản"
        message="Tài khoản sẽ không thể đăng nhập."
        onClose={() => setOpen(false)}
        onConfirm={onConfirm}
        danger
      />
    </>
  );
}

const button = (name) => screen.getByRole('button', { name });
function openDialog(onConfirm) {
  render(
    <StrictMode>
      <Example onConfirm={onConfirm} />
    </StrictMode>
  );
  const trigger = button('Khóa');
  trigger.focus();
  fireEvent.click(trigger);
  return screen.getByRole('dialog', { name: 'Khóa tài khoản' });
}

describe('Modal', () => {
  it('does not call showModal again if the dialog is already open', () => {
    const show = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    // Simulate an already open dialog before Modal's layout effect runs.
    function markOpen(child) {
      if (child) child.closest('dialog').open = true;
    }
    render(
      <Modal isOpen title="Thông báo" onClose={vi.fn()}>
        <span ref={markOpen} />
      </Modal>
    );
    expect(show).not.toHaveBeenCalled();
  });
});

describe('ConfirmDialog', () => {
  it('starts on cancel and restores focus after Escape without confirming', () => {
    const confirm = vi.fn();
    const dialog = openDialog(confirm);
    expect(button('Hủy')).toHaveFocus();
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button('Khóa')).toHaveFocus();
    expect(confirm).not.toHaveBeenCalled();
  });

  it('locks all dismissal paths and accepts only one pending confirmation', async () => {
    let resolve;
    const confirm = vi.fn(
      () =>
        new Promise((done) => {
          resolve = done;
        })
    );
    const dialog = openDialog(confirm);
    fireEvent.click(button('Xác nhận'));
    fireEvent.click(button('Đang xử lý…'));
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog).toHaveAttribute('aria-busy', 'true');
    expect(button('Hủy')).toBeDisabled();
    expect(button('Đóng hộp thoại')).toBeDisabled();
    expect(confirm).toHaveBeenCalledOnce();
    await act(async () => resolve());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('clears an earlier failure when the parent closes and reopens the dialog', async () => {
    const confirm = vi.fn().mockRejectedValue(new Error('Failed'));
    const props = { title: 'Xác nhận', message: 'Tiếp tục?', onConfirm: confirm, onClose: vi.fn() };
    const { rerender } = render(<ConfirmDialog {...props} isOpen />);
    fireEvent.click(button('Xác nhận'));
    await screen.findByRole('alert');
    rerender(<ConfirmDialog {...props} isOpen={false} />);
    rerender(<ConfirmDialog {...props} isOpen />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(button('Hủy')).toHaveFocus();
  });

  it('keeps the dialog open on failure and lets the user try again', async () => {
    const confirm = vi.fn().mockRejectedValueOnce(new Error('Failed')).mockResolvedValueOnce();
    openDialog(confirm);
    button('Xác nhận').focus();
    fireEvent.click(button('Xác nhận'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Vui lòng thử lại');
    expect(button('Hủy')).toHaveFocus();
    await act(async () => fireEvent.click(button('Xác nhận')));
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
