import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DashboardPage } from '../pages/DashboardPage';

describe('DashboardPage', () => {
  it('renders BlueMoon system overview heading', () => {
    render(<DashboardPage />);
    expect(screen.getByText('Tổng quan hệ thống BlueMoon')).toBeInTheDocument();
  });
});
