export function LoadingSkeleton({ rows = 4, label = 'Đang tải dữ liệu…' }) {
  return (
    <div role="status" className="space-y-4 px-4 py-5 motion-safe:animate-pulse">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} aria-hidden="true" className="flex items-center gap-6">
          <span className="h-3 w-1/4 rounded bg-slate-200" />
          <span className="h-3 flex-1 rounded bg-slate-100" />
          <span className="h-5 w-16 rounded-full bg-slate-200" />
        </div>
      ))}
    </div>
  );
}
