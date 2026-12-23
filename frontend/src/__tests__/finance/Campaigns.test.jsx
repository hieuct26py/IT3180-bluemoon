import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import { VoluntaryCampaignPage } from '../../pages/VoluntaryCampaignPage';
import { financeService as api } from '../../services/financeService';

const campaign = { id: 'q', code: 'Q1', name: 'Quỹ khuyến học', isActive: true };
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.spyOn(api, 'campaigns').mockResolvedValue({ rows: [campaign], total: 1, totalPages: 1 });
  vi.spyOn(api, 'campaignStats').mockResolvedValue([
    { feeTypeId: 'q', totalAmount: 690000, participatingHouseholds: 4, contributionCount: 8 },
  ]);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
});
it('distinguishes contributing households from the number of payments', async () => {
  render(<VoluntaryCampaignPage />);
  expect(await screen.findByText('690.000 đ')).toBeVisible();
  expect(screen.getByText('4')).toBeVisible();
  expect(screen.queryByText('8')).toBeNull();
});
it('keeps unknown contributions distinct from zero when statistics are unavailable', async () => {
  api.campaignStats.mockRejectedValueOnce(new Error('Offline'));
  render(<VoluntaryCampaignPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tải được số liệu');
  expect(screen.queryByText('0 đ')).toBeNull();
  fireEvent.click(screen.getByText('Thử lại'));
  expect(await screen.findByText('690.000 đ')).toBeVisible();
});
it('requires confirmation before stopping a campaign', async () => {
  const update = vi.spyOn(api, 'updateFee').mockResolvedValue({});
  render(<VoluntaryCampaignPage />);
  fireEvent.click(await screen.findByText('Dừng nhận'));
  expect(screen.getByText('Xác nhận')).toHaveClass('bg-red-600');
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText('Đã dừng nhận đóng góp cho Quỹ khuyến học.')).toBeVisible();
  expect(update).toHaveBeenCalledWith('q', { isActive: false });
});
it('starts a new voluntary campaign through its dedicated endpoint', async () => {
  const create = vi.spyOn(api, 'createCampaign').mockResolvedValue({});
  render(<VoluntaryCampaignPage />);
  fireEvent.click(screen.getByText('Tạo đợt đóng góp'));
  fireEvent.change(screen.getByLabelText(/Mã quỹ/), { target: { value: 'qh2' } });
  fireEvent.change(screen.getByLabelText(/Tên đợt/), { target: { value: 'Quỹ hè' } });
  fireEvent.click(screen.getByText('Lưu đợt đóng góp'));
  await waitFor(() =>
    expect(create).toHaveBeenCalledWith({ code: 'QH2', name: 'Quỹ hè', description: '' })
  );
});
it('distinguishes a missing campaign in the response from a genuine zero', async () => {
  api.campaignStats.mockResolvedValueOnce([
    { feeTypeId: 'other', totalAmount: 10000, participatingHouseholds: 1, contributionCount: 1 },
  ]);
  const { unmount } = render(<VoluntaryCampaignPage />);
  expect(await screen.findByText(campaign.name)).toBeVisible();
  await waitFor(() => expect(screen.queryByText('Đang tải số liệu quỹ…')).toBeNull());
  expect(screen.queryByText('0 đ')).toBeNull();
  expect(screen.queryByText('10.000 đ')).toBeNull();
  unmount();
  api.campaignStats.mockResolvedValueOnce([
    { feeTypeId: 'q', totalAmount: 0, participatingHouseholds: 0, contributionCount: 0 },
  ]);
  render(<VoluntaryCampaignPage />);
  expect(await screen.findByText('0 đ')).toBeVisible();
});
it('keeps the name and code after a duplicate and lets the user correct the code', async () => {
  const create = vi.spyOn(api, 'createCampaign').mockRejectedValueOnce(new Error('Trùng mã quỹ'));
  render(<VoluntaryCampaignPage />);
  fireEvent.click(screen.getByText('Tạo đợt đóng góp'));
  fireEvent.change(screen.getByLabelText(/Mã quỹ/), { target: { value: 'Q1' } });
  fireEvent.change(screen.getByLabelText(/Tên đợt/), { target: { value: 'Quỹ hè' } });
  fireEvent.click(screen.getByText('Lưu đợt đóng góp'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Trùng mã quỹ');
  expect(screen.getByLabelText(/Tên đợt/)).toHaveValue('Quỹ hè');
  expect(screen.getByLabelText(/Mã quỹ/)).toHaveValue('Q1');
  create.mockResolvedValueOnce({});
  fireEvent.change(screen.getByLabelText(/Mã quỹ/), { target: { value: 'Q2' } });
  fireEvent.click(screen.getByText('Lưu đợt đóng góp'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(create).toHaveBeenLastCalledWith({ code: 'Q2', name: 'Quỹ hè', description: '' });
});
it('reopens a stopped campaign and refreshes both amounts and the list', async () => {
  api.campaigns.mockResolvedValueOnce({
    rows: [{ ...campaign, isActive: false }], total: 1, totalPages: 1,
  });
  const update = vi.spyOn(api, 'updateFee').mockResolvedValue({});
  render(<VoluntaryCampaignPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Mở lại ' + campaign.name }));
  expect(screen.getByText('Xác nhận')).not.toHaveClass('bg-red-600');
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText('Đang nhận')).toBeVisible();
  expect(screen.getByText('Đã mở lại Quỹ khuyến học.')).toBeVisible();
  expect(update).toHaveBeenCalledWith('q', { isActive: true });
  expect(api.campaignStats).toHaveBeenCalledTimes(2);
  expect(api.campaigns).toHaveBeenCalledTimes(2);
});
it('keeps the dialog on failure and only reports success after a retry', async () => {
  const update = vi.spyOn(api, 'updateFee')
    .mockRejectedValueOnce(new Error('Không thể dừng nhận.'))
    .mockResolvedValueOnce({});
  render(<VoluntaryCampaignPage />);
  fireEvent.click(await screen.findByText('Dừng nhận'));
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Không thể dừng nhận.');
  expect(screen.queryByText(/Đã dừng nhận đóng góp/)).toBeNull();
  expect(api.campaigns).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText('Đã dừng nhận đóng góp cho Quỹ khuyến học.')).toBeVisible();
  expect(update).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('dialog')).toBeNull();
});
it('clears a previous success when the next confirmation is canceled', async () => {
  api.campaigns.mockResolvedValueOnce({
    rows: [{ ...campaign, isActive: false }], total: 1, totalPages: 1,
  });
  const update = vi.spyOn(api, 'updateFee').mockResolvedValue({});
  render(<VoluntaryCampaignPage />);
  fireEvent.click(await screen.findByText('Mở lại'));
  fireEvent.click(screen.getByText('Xác nhận'));
  expect(await screen.findByText('Đã mở lại Quỹ khuyến học.')).toBeVisible();
  fireEvent.click(await screen.findByText('Dừng nhận'));
  fireEvent.click(screen.getByText('Hủy'));
  expect(screen.queryByText('Đã mở lại Quỹ khuyến học.')).toBeNull();
  expect(screen.queryByText(/Đã dừng nhận đóng góp/)).toBeNull();
  expect(update).toHaveBeenCalledOnce();
});
