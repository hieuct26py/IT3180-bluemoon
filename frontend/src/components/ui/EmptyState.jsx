import { Inbox } from 'lucide-react';

export function EmptyState({ title = 'Chưa có dữ liệu', description, action }) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
      <Inbox aria-hidden="true" className="h-8 w-8 text-slate-400" />
      <p className="font-medium text-slate-900">{title}</p>
      {description && <p className="max-w-md text-sm text-slate-600">{description}</p>}
      {action}
    </div>
  );
}
