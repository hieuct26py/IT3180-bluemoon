import { Building2, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Layout({ children }) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Building2 className="h-6 w-6 text-blue-600" />
          <span className="font-semibold text-lg text-slate-900">BlueMoon Management</span>
        </div>
        {user && (
          <div className="flex items-center gap-4 text-sm">
            <span className="text-slate-600">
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
              Đăng xuất
            </button>
          </div>
        )}
      </header>
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto">{children}</main>
    </div>
  );
}
