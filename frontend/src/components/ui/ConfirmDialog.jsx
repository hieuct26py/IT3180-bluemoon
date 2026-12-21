import { useEffect, useRef, useState } from 'react';
import { Modal } from './Modal';

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Xác nhận',
  onConfirm,
  onClose,
  danger = false,
  errorMessage = 'Không thể thực hiện thao tác. Vui lòng thử lại.',
}) {
  const cancelRef = useRef(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isOpen) setFailed(false);
    else if (failed && !busy) cancelRef.current?.focus();
  }, [isOpen, failed, busy]);

  function close() {
    setFailed(false);
    onClose();
  }

  async function handleConfirm() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await onConfirm();
    } catch {
      setFailed(true);
      return;
    } finally {
      pending.current = false;
      setBusy(false);
    }
    close();
  }

  return (
    <Modal isOpen={isOpen} title={title} onClose={close} busy={busy} initialFocusRef={cancelRef}>
      <p className="text-sm leading-6 text-slate-700">{message}</p>
      {failed && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {errorMessage}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3 text-sm font-medium">
        <button
          type="button"
          ref={cancelRef}
          disabled={busy}
          className="rounded-lg border border-slate-300 px-4 py-2 hover:bg-slate-50 disabled:opacity-50"
          onClick={close}
        >
          Hủy
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleConfirm}
          className={`rounded-lg px-4 py-2 text-white disabled:opacity-60 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
        >
          {busy ? 'Đang xử lý…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
