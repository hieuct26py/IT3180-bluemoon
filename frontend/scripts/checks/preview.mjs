import assert from 'node:assert/strict';
import test from 'node:test';
import { checkPreview } from '../deployment.mjs';

const site = 'https://web.example.org';
const env = { VITE_API_BASE_URL: 'https://api.example.org/api' };

function check({ title = 'BlueMoon', database = 'up', origin = site, credentials = 'true', status = 200 } = {}) {
  return checkPreview(site, env, async (url, options) => {
    assert.equal(options.method ?? 'GET', 'GET');
    assert.equal(options.redirect, 'error');
    if (url === site + '/fee-types/history') {
      return new Response('<title>' + title + '</title><div id="root"></div>', {
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }
    assert.equal(url, env.VITE_API_BASE_URL + '/health');
    assert.deepEqual(options.headers, { Origin: site });
    return Response.json({
      success: true,
      data: { service: 'bluemoon-backend', status: 'ok', database },
    }, {
      status,
      headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-credentials': credentials,
      },
    });
  });
}

test('accepts a working SPA entry point and a healthy API for the selected origin', () => check());
test('rejects unrelated HTML and API failures', async () => {
  await assert.rejects(check({ title: 'Sign in' }), /BlueMoon/);
  await assert.rejects(check({ status: 503 }), /health/);
  await assert.rejects(check({ database: 'down' }), /cơ sở dữ liệu/);
});
test('requires explicit credentialed CORS for the preview URL', async () => {
  await assert.rejects(check({ origin: '*' }), /CORS/);
  await assert.rejects(check({ credentials: 'false' }), /CORS/);
});
