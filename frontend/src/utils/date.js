const VIETNAM_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Trả về ngày hiện tại theo múi giờ Việt Nam (UTC+7) dưới dạng YYYY-MM-DD.
 * @param {Date} [now]
 * @returns {string}
 */
export function getTodayInVietnam(now = new Date()) {
  const parts = VIETNAM_DATE_FORMATTER.formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}
