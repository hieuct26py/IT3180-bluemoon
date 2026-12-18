export function ModulePlaceholderPage({ title, description, version = 'v1.0' }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-2">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
          {version}
        </span>
      </div>
      <p className="text-sm text-slate-600">{description}</p>
    </div>
  );
}
