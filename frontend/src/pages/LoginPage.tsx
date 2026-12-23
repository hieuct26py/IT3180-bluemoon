import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { Building2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user, login, sessionStatus, retrySession, passwordChanged } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting || sessionStatus === 'checking') return;
    if (!username.trim()) {
      setError('Vui lòng nhập tên đăng nhập.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      setPassword('');
      if (status === 429) setError('Đã thử quá nhiều lần. Vui lòng đợi ít phút rồi đăng nhập lại.');
      else if (status === 401 || status === 403) setError('Tên đăng nhập hoặc mật khẩu không đúng.');
      else setError('Không thể đăng nhập. Hãy kiểm tra kết nối và thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-8">
        <div className="flex flex-col items-center mb-6">
          <div className="p-3 bg-blue-50 rounded-full mb-3">
            <Building2 className="h-8 w-8 text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Chung cư BlueMoon</h1>
          <p className="text-sm text-slate-500 mt-1">Hệ thống Quản lý Cư dân & Thu phí BQT</p>
        </div>

        {sessionStatus === 'error' && !error && (
          <div role="alert" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Chưa kiểm tra được phiên đăng nhập. Bạn có thể đăng nhập hoặc{' '}
            <button
              type="button"
              disabled={submitting}
              onClick={retrySession}
              className="font-medium underline disabled:opacity-60"
            >
              Kiểm tra lại phiên
            </button>
          </div>
        )}
        {passwordChanged && !error && (
          <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            Đã đổi mật khẩu. Vui lòng đăng nhập lại bằng mật khẩu mới.
          </p>
        )}
        {error && (
          <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-slate-700 mb-1">
              Tên đăng nhập
            </label>
            <input
              id="username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={50}
              autoComplete="username"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">
              Mật khẩu
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={72}
              autoComplete="current-password"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || sessionStatus === 'checking'}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium rounded-lg cursor-pointer transition-colors"
          >
            {sessionStatus === 'checking'
              ? 'Đang kiểm tra phiên…'
              : submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </div>
  );
}
