import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { apiClient } from '../services/apiClient';

const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [sessionStatus, setSessionStatus] = useState('checking');
  const pendingCheck = useRef(null);

  useEffect(() => {
    if (sessionStatus !== 'checking') return;
    let active = true;

    // Reuse the pending request when StrictMode re-runs the effect.
    pendingCheck.current ??= apiClient.get('/auth/me', { timeout: 10000 }).finally(() => {
      pendingCheck.current = null;
    });
    pendingCheck.current
      .then(({ data }) => {
        if (!active) return;
        setUser(data.data.user);
        setSessionStatus('ready');
      })
      .catch((error) => {
        if (!active) return;
        setSessionStatus(error.response?.status === 401 ? 'ready' : 'error');
      });

    return () => {
      active = false;
    };
  }, [sessionStatus]);

  useEffect(() => {
    if (!user) return;
    // Observe final failures after apiClient has tried to renew the cookie.
    const id = apiClient.interceptors.response.use(undefined, (error) => {
      const sessionRejected = error.config?.url === '/auth/refresh' || error.config?.retried;
      if (error.response?.status === 401 && sessionRejected) {
        setUser((current) => (current === user ? null : current));
      }
      throw error;
    });
    return () => apiClient.interceptors.response.eject(id);
  }, [user]);

  const retrySession = () => setSessionStatus('checking');

  const login = async (username, password) => {
    const res = await apiClient.post('/auth/login', { username, password });
    setUser(res.data.data.user);
    setSessionStatus('ready');
  };

  const logout = async () => {
    await apiClient.post('/auth/logout');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, sessionStatus, retrySession, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
