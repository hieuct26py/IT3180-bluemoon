import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Layout } from '../components/Layout';
import * as AuthContext from '../context/AuthContext';

function renderLayoutWithRole(role) {
  vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
    user: { fullName: 'Test User', role },
    logout: vi.fn(),
  });

  return render(
    <MemoryRouter>
      <Layout>
        <div>Page Content</div>
      </Layout>
    </MemoryRouter>
  );
}

describe('Layout navigation by role', () => {
  it('shows staff resident routes and hides accountant-only export routes', () => {
    renderLayoutWithRole('STAFF');
    expect(screen.getByText('Căn hộ')).toBeInTheDocument();
    expect(screen.getByText('Tạm trú / Tạm vắng')).toBeInTheDocument();
    expect(screen.getByText('Xuất cơ quan chức năng')).toBeInTheDocument();
    expect(screen.queryByText('Xuất báo cáo')).not.toBeInTheDocument();
    expect(screen.queryByText('Import thu hộ dịch vụ')).not.toBeInTheDocument();
  });

  it('shows accountant report and utility routes while hiding staff-only routes', () => {
    renderLayoutWithRole('ACCOUNTANT');
    expect(screen.getByText('Xuất báo cáo')).toBeInTheDocument();
    expect(screen.getByText('Import thu hộ dịch vụ')).toBeInTheDocument();
    expect(screen.queryByText('Tạm trú / Tạm vắng')).not.toBeInTheDocument();
    expect(screen.queryByText('Xuất cơ quan chức năng')).not.toBeInTheDocument();
  });

  it('shows all navigation sections for ADMIN', () => {
    renderLayoutWithRole('ADMIN');
    expect(screen.getByText('Dashboard KPI')).toBeInTheDocument();
    expect(screen.getByText('Hộ khẩu')).toBeInTheDocument();
    expect(screen.getByText('Xuất báo cáo')).toBeInTheDocument();
    expect(screen.getByText('Đối soát thu hộ')).toBeInTheDocument();
  });
});
