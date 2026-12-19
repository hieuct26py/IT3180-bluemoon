import { useRef, useState } from 'react';
import { apiClient } from '../services/apiClient';
import { unwrapResponse } from '../services/serviceHelpers';

/**
 * Mount once per collection form. Keep this instance for retries and remount
 * only for a new payment, after checking the outcome of any uncertain request.
 */
export function usePaymentSubmission() {
  const [key] = useState(() => crypto.randomUUID());
  const [status, setStatus] = useState('idle');
  const attempt = useRef(null);

  function submitPayment(payload) {
    const body = JSON.stringify(payload);
    // A React state update alone cannot guard two clicks in the same render.
    attempt.current ??= { body, request: null };
    const payment = attempt.current;
    if (payment.body !== body) {
      return Promise.reject(
        new Error('Thông tin thu đã thay đổi. Hãy kiểm tra giao dịch trước khi lập phiếu mới.')
      );
    }
    if (payment.request) return payment.request;

    setStatus('submitting');
    payment.request = apiClient
      .post('/payments', body, {
        headers: { 'Idempotency-Key': key },
        timeout: 30000,
      })
      .then(unwrapResponse)
      .then((result) => {
        setStatus('success');
        return result;
      })
      .catch((error) => {
        // Only an explicit retry may resend the original body and key.
        payment.request = null;
        setStatus('error');
        throw error;
      });
    return payment.request;
  }

  return { submitPayment, status };
}
