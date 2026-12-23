import { Link, matchPath, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { ROLES } from '../config/navigation';

const collectors = [ROLES.ADMIN, ROLES.ACCOUNTANT];
const details = [
  { path: '/households/:id', parent: '/households', label: 'Chi tiết hộ khẩu' },
  { path: '/fee-types/history', parent: '/fee-types', label: 'Lịch sử đơn giá', roles: [ROLES.ADMIN] },
  { path: '/billing-periods/:id', parent: '/billing-periods', label: 'Chi tiết kỳ thu' },
  { path: '/invoices/:id', parent: '/billing-periods', label: 'Chi tiết hóa đơn' },
  { path: '/receipts/:id', parent: '/payments/history', label: 'Biên lai' },
  { path: '/payments/voided', parent: '/payments/history', label: 'Phiếu đã hủy', roles: collectors },
  { path: '/payments/:id/void', parent: '/payments/history', label: 'Hủy phiếu thu', roles: collectors },
];

export function Breadcrumbs({ groups, role }) {
  const { pathname } = useLocation();
  if (pathname === '/') return null;
  const items = groups.flatMap((group) => group.items);
  const detail = details.find(({ path }) => matchPath(path, pathname));
  if (detail?.roles && !detail.roles.includes(role)) return null;
  const active = items.find(({ to }) => matchPath(to, detail?.parent ?? pathname));
  if (!active) return null;
  return (
    <nav aria-label="Đường dẫn" className="mb-4 text-sm text-slate-600 print:hidden">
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
          {detail?.label ?? active.label}
        </li>
      </ol>
    </nav>
  );
}
