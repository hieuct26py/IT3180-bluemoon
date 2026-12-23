import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Building2, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { NAV_GROUPS } from '../config/navigation';
import { Breadcrumbs } from './Breadcrumbs';

export function Layout({ children }) {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutFailed, setLogoutFailed] = useState(false);
  const menu = useRef(null);
  const { key } = useLocation();

  // Browser back/forward can change the page without a click on a menu item.
  useEffect(() => {
    if (menu.current?.open) menu.current.close();
  }, [key]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutFailed(false);
    try {
      await logout();
    } catch {
      // The browser may still have valid cookies. Never claim logout succeeded.
      setLogoutFailed(true);
    } finally {
      setLoggingOut(false);
    }
  }

  useEffect(() => {
    if (!mobileMenuOpen || !window.matchMedia) return;
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeOnDesktop = () => {
      if (desktop.matches) menu.current?.close();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [mobileMenuOpen]);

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
                end={item.to !== '/households'}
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
    <div className="min-h-screen flex flex-col bg-slate-50 overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-blue-700 focus:p-3 focus:text-white"
      >
        Đến nội dung chính
      </a>
      <header className="bg-white border-b border-slate-200 px-4 lg:px-6 py-3 flex items-center justify-between gap-2 sticky top-0 z-20">
        <div className="flex items-center gap-1 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              menu.current.showModal();
              setMobileMenuOpen(true);
            }}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav"
            aria-haspopup="dialog"
            aria-label="Mở menu điều hướng"
            className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <Menu aria-hidden="true" className="h-5 w-5" />
          </button>
          <Building2 className="h-6 w-6 text-blue-600" />
          <span className="font-semibold text-lg text-slate-900">BlueMoon<span className="hidden md:inline"> Management</span></span>
          {import.meta.env.VITE_USE_MOCK === 'true' && (
            <span className="rounded-md bg-amber-100 px-2 py-1 text-xs text-amber-900">Mẫu</span>
          )}
        </div>
        {user && (
          <div className="flex items-center gap-3 sm:gap-4 text-sm">
            <span className="text-slate-600 hidden sm:inline max-w-60 truncate">
              {user.fullName}{' '}
              <span className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                {user.role}
              </span>
            </span>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-red-600 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</span>
            </button>
          </div>
        )}
      </header>
      {logoutFailed && (
        <p role="alert" className="border-b border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-800">
          Chưa xác nhận được đăng xuất. Hãy kiểm tra kết nối và bấm Đăng xuất lại trước khi rời máy.
        </p>
      )}

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 bg-white p-4">
          {renderNavLinks()}
        </aside>

        <dialog
          id="mobile-nav"
          ref={menu}
          aria-label="Menu"
          onClose={() => setMobileMenuOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) menu.current.close();
          }}
          className="m-0 h-dvh max-h-dvh w-72 max-w-[88vw] bg-white shadow-xl backdrop:bg-slate-900/40"
        >
          <div className="min-h-full p-4">
            <div className="mb-4 flex items-center justify-between gap-2">
              <span className="truncate font-semibold">{user?.fullName}</span>
              <button
                type="button"
                aria-label="Đóng menu"
                className="rounded-lg p-2 hover:bg-slate-100"
                onClick={() => menu.current.close()}
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            {mobileMenuOpen && renderNavLinks(() => menu.current.close())}
          </div>
        </dialog>

        <main id="main-content" tabIndex={-1} className="flex-1 scroll-mt-20 p-4 sm:p-6 min-w-0 w-full">
          <Breadcrumbs groups={visibleGroups} role={user?.role} />
          {children}
        </main>
      </div>
    </div>
  );
}
