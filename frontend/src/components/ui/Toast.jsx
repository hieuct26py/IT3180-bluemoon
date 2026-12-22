import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, CircleAlert, Info, X } from 'lucide-react';

const icons = { success: CheckCircle2, error: CircleAlert, info: Info };

export function Toast(props) {
  return props.message ? <ToastMessage {...props} /> : null;
}

function ToastMessage({
  message,
  tone = 'info',
  onDismiss,
  duration = tone === 'error' ? 0 : 5000,
}) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const dismiss = useRef(onDismiss);
  const Icon = icons[tone] ?? Info;

  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (duration <= 0 || hovered || focused) return;
    const timer = setTimeout(() => dismiss.current(), duration);
    return () => clearTimeout(timer);
  }, [message, tone, duration, hovered, focused]);

  return (
    <div
      className="fixed inset-x-4 bottom-4 z-50 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900 shadow-lg sm:left-auto sm:max-w-sm"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <Icon
        aria-hidden="true"
        className={`h-5 w-5 shrink-0 ${tone === 'error' ? 'text-red-600' : tone === 'success' ? 'text-emerald-600' : 'text-blue-600'}`}
      />
      <p role={tone === 'error' ? 'alert' : 'status'} className="flex-1 break-words">
        {message}
      </p>
      <button
        type="button"
        aria-label="Đóng thông báo"
        className="rounded p-1 hover:bg-slate-100"
        onClick={onDismiss}
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}
