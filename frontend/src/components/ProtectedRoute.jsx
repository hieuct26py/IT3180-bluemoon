import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ children, allowedRoles }) {
  const { user, sessionStatus, retrySession } = useAuth();

  if (sessionStatus === 'checking') {
    return (
      <p role="status" className="p-8 text-center text-slate-600">
        Đang kiểm tra phiên đăng nhập…
      </p>
    );
  }

  if (sessionStatus === 'error') {
    return (
      <main className="mx-auto max-w-md p-8 text-center">
        <p role="alert">Chưa thể kiểm tra phiên đăng nhập. Vui lòng kiểm tra kết nối và thử lại.</p>
        <button
          type="button"
          onClick={retrySession}
          className="mt-4 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
        >
          Thử lại
        </button>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
