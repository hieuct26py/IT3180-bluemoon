import { useId, useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';

export function Modal({ isOpen, title, children, onClose, busy = false, initialFocusRef }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useLayoutEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    // A modal dialog keeps keyboard focus inside and makes the background inert.
    if (!dialog.open) dialog.showModal();
    initialFocusRef?.current?.focus();
    return () => {
      dialog.close();
      if (trigger?.isConnected) trigger.focus();
    };
  }, [isOpen, initialFocusRef]);

  if (!isOpen) return null;
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-busy={busy}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/50"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Đóng hộp thoại"
          className="rounded-md p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
          disabled={busy}
          onClick={onClose}
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}
