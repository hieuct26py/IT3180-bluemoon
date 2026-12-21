import { Link, matchPath, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export function Breadcrumbs({ groups }) {
  const { pathname } = useLocation();
  if (pathname === '/') return null;
  const items = groups.flatMap((group) => group.items);
  const detail = matchPath('/households/:id', pathname);
  const active = items.find(({ to }) => matchPath(to, detail ? '/households' : pathname));
  if (!active) return null;
  return (
    <nav aria-label="Đường dẫn" className="mb-4 text-sm text-slate-600">
      <ol className="flex flex-wrap items-center gap-2">
        <li><Link className="hover:underline" to="/">Tổng quan</Link></li>
        {detail && (
          <li className="flex items-center gap-2">
            <ChevronRight aria-hidden="true" className="size-4" />
            <Link className="hover:underline" to={active.to}>{active.label}</Link>
          </li>
        )}
        <li aria-current="page" className="flex items-center gap-2 font-medium text-slate-900">
          <ChevronRight aria-hidden="true" className="size-4 text-slate-500" />
          {detail ? 'Chi tiết hộ khẩu' : active.label}
        </li>
      </ol>
    </nav>
  );
}
