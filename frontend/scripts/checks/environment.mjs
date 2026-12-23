import assert from 'node:assert/strict';
import test from 'node:test';
import { deploymentApi } from '../deployment.mjs';

const api = 'https://api.example.org/api';

test('uses an absolute API base and removes a trailing slash', () => {
  assert.equal(deploymentApi({ VITE_API_BASE_URL: api }), api);
  assert.equal(deploymentApi({ VITE_API_BASE_URL: api + '/', VITE_USE_MOCK: 'false' }), api);
});

test('blocks MSW in a hosted build', () => {
  assert.throws(() => deploymentApi({ VITE_API_BASE_URL: api, VITE_USE_MOCK: 'true' }), /VITE_USE_MOCK/);
});

test('rejects a missing, local or malformed deployment URL without printing its value', () => {
  for (const raw of [
    undefined, 'https:example.org/api', '/api', 'https://localhost/api', 'https://127.0.0.1/api', 'http://api.example.org/api',
    'https://example.org', 'https://user:pass@example.org/api', api + '?x=1', api + '#x',
  ]) {
    assert.throws(() => deploymentApi({ VITE_API_BASE_URL: raw }),
      (error) => error.message.startsWith('VITE_API_BASE_URL') && !error.message.includes('pass'));
  }
});
