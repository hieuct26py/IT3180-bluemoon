import { apiClient } from './apiClient';

/**
 * Remove empty query parameters so URL query strings remain clean.
 * @param {Record<string, unknown>} [params]
 * @returns {Record<string, unknown>}
 */
export function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );
}

/**
 * Unwrap standard BlueMoon API envelope `{ success, data, meta, error }`.
 * @param {import('axios').AxiosResponse} response
 * @returns {{ data: any, meta: any }}
 */
export function unwrapResponse(response) {
  const payload = response?.data ?? {};
  return {
    data: payload.data ?? null,
    meta: payload.meta ?? null,
  };
}

/**
 * Perform a GET request expecting a binary file (Excel/CSV) and trigger download.
 * @param {string} url
 * @param {Record<string, unknown>} [params]
 * @param {string} [fallbackFilename]
 */
export async function downloadFile(url, params = {}, fallbackFilename = 'export.xlsx') {
  const response = await apiClient.get(url, {
    params: cleanParams(params),
    responseType: 'blob',
  });

  const disposition = response.headers?.['content-disposition'] || '';
  const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  const filename = match ? decodeURIComponent(match[1]) : fallbackFilename;

  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}
