import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { LoginPage } from '../pages/LoginPage';
import { apiClient } from '../services/apiClient';

const originalAdapter = apiClient.defaults.adapter;
const deepLink = '/households/hh-1?tab=members#details';
const staff = { fullName: 'Nguyễn An', role: 'STAFF' };

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
});

function ok(config, user = staff) {
  return { config, status: 200, data: { data: { user } } };
}

function fail(config, status) {
  return Promise.reject({ config, response: { status } });
}

function Detail() {
  const { user, logout } = useAuth();
  const { pathname, search, hash } = useLocation();
  return (
    <>
      <h1>{user.fullName}</h1>
      <p>{pathname + search + hash}</p>
      <button onClick={logout}>Đăng xuất</button>
    </>
  );
}

function openPage(adapter, path = deepLink) {
  apiClient.defaults.adapter = vi.fn(adapter);
  render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<p>Tổng quan</p>} />
            <Route
              path="/households/:id"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'STAFF']}>
                  <Detail />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </StrictMode>
  );
  return apiClient.defaults.adapter;
}

describe('Restoring a cookie session', () => {
  it('waits for one session check without flashing login or private content', async () => {
    let resolveCheck;
    const adapter = openPage((config) => new Promise((resolve) => {
      resolveCheck = () => resolve(ok(config));
    }));
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(adapter).toHaveBeenCalledWith(expect.objectContaining({
      method: 'get', url: '/auth/me', withCredentials: true,
    }));
    resolveCheck();
    expect(await screen.findByText(staff.fullName)).toBeInTheDocument();
    expect(screen.getByText(deepLink)).toBeInTheDocument();
  });

  it('keeps the original URL when refresh succeeds', async () => {
    const adapter = openPage(async (config) =>
      config.url === '/auth/me' && !config.retried ? fail(config, 401) : ok(config)
    );
    expect(await screen.findByText(deepLink)).toBeInTheDocument();
    expect(adapter.mock.calls.map(([config]) => config.url)).toEqual([
      '/auth/me', '/auth/refresh', '/auth/me',
    ]);
    const refresh = adapter.mock.calls[1][0];
    expect(refresh.method).toBe('post');
    expect(refresh.data).toBeUndefined();
    expect(refresh.timeout).toBeGreaterThan(0);
  });

  it('enforces the restored role before rendering a restricted page', async () => {
    openPage(async (config) => ok(config, { ...staff, role: 'ACCOUNTANT' }));
    expect(await screen.findByText('Tổng quan')).toBeInTheDocument();
    expect(screen.queryByText(staff.fullName)).not.toBeInTheDocument();
  });

  it('can retry the session check on /login without sending credentials', async () => {
    let online = false;
    const adapter = openPage(async (config) => online ? ok(config) : fail(config, 503), '/login');
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa kiểm tra được phiên');
    online = true;
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra lại phiên' }));
    expect(await screen.findByText('Tổng quan')).toBeInTheDocument();
    expect(adapter.mock.calls.map(([c]) => c.url)).toEqual(['/auth/me', '/auth/me']);
  });

  it('allows a fresh login after both cookies expire', async () => {
    const adapter = openPage(async (config) =>
      config.url === '/auth/login' ? ok(config) : fail(config, 401)
    );
    fireEvent.change(await screen.findByLabelText('Tên đăng nhập'), { target: { value: 'staff' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByText('Tổng quan')).toBeInTheDocument();
    expect(adapter).toHaveBeenCalledTimes(3);
    expect(adapter.mock.calls[2][0].timeout).toBeGreaterThan(0);
  });

  it.each([undefined, 429, 503])('retries a failed check (%s) on the same page', async (status) => {
    let available = false;
    openPage(async (config) => {
      if (available) return ok(config);
      if (status) return fail(config, status);
      throw new Error('Network Error');
    });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText(staff.fullName)).not.toBeInTheDocument();
    available = true;
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText(deepLink)).toBeInTheDocument();
  });

  it('does not treat a refresh outage as a rejected session', async () => {
    openPage(async (config) => fail(config, config.url === '/auth/refresh' ? 503 : 401));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByLabelText('Tên đăng nhập')).not.toBeInTheDocument();
  });

  it('keeps the session on forbidden actions but leaves the page on refresh rejection', async () => {
    openPage(async (config) => {
      if (config.url === '/auth/me') return ok(config);
      return fail(config, config.url === '/users' ? 403 : 401);
    });
    expect(await screen.findByText(deepLink)).toBeInTheDocument();
    await expect(apiClient.get('/users')).rejects.toMatchObject({ response: { status: 403 } });
    expect(screen.getByText(staff.fullName)).toBeInTheDocument();
    await act(async () => {
      await expect(apiClient.get('/households')).rejects.toMatchObject({ response: { status: 401 } });
    });
    expect(await screen.findByLabelText('Tên đăng nhập')).toBeInTheDocument();
  });

  it('logs out a restored user without starting another session check', async () => {
    const adapter = openPage(async (config) => ok(config));
    fireEvent.click(await screen.findByRole('button', { name: 'Đăng xuất' }));
    expect(await screen.findByLabelText('Tên đăng nhập')).toBeInTheDocument();
    expect(adapter.mock.calls.map(([config]) => config.url)).toEqual(['/auth/me', '/auth/logout']);
    expect(adapter.mock.calls[1][0].timeout).toBeGreaterThan(0);
  });
});
