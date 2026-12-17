import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Building2, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { NAV_GROUPS } from '../config/navigation';

export function Layout({ children }) {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => !item.allowedRoles || (user?.role && item.allowedRoles.includes(user.role))
    ),
  })).filter((group) => group.items.length > 0);

  const renderNavLinks = (onNavigate) => (
    <nav className="space-y-5" aria-label="Điều hướng chính">
      {visibleGroups.map((group) => (
        <div key={group.group} className="space-y-1">
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            {group.group}
          </p>
          {group.items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-4 lg:px-6 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Mở menu điều hướng"
            className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Building2 className="h-6 w-6 text-blue-600" />
          <span className="font-semibold text-lg text-slate-900">BlueMoon Management</span>
        </div>
        {user && (
          <div className="flex items-center gap-3 sm:gap-4 text-sm">
            <span className="text-slate-600 hidden sm:inline">
              {user.fullName}{' '}
              <span className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                {user.role}
              </span>
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-red-600 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Đăng xuất</span>
            </button>
          </div>
        )}
      </header>

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 bg-white p-4">
          {renderNavLinks()}
        </aside>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-30 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-40 w-64 max-w-[80vw] bg-white h-full p-4 overflow-y-auto shadow-lg">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </aside>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 min-w-0">{children}</main>
      </div>
    </div>
  );
}
