import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '../pages/DashboardPage';
import * as AuthContext from '../context/AuthContext';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DashboardPage', () => {
  it('renders BlueMoon system overview heading', () => {
    vi.spyOn(AuthContext, 'useAuth').mockReturnValue({
      user: { role: 'STAFF', fullName: 'Cán bộ' },
    });
    render(<DashboardPage />);
    expect(screen.getByText('Tổng quan hệ thống BlueMoon')).toBeInTheDocument();
  });
});
