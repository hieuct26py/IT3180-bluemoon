const request = require('supertest');
const {
  DEFAULT_FRONTEND_ORIGIN,
  normalizeOrigin,
  parseAllowedOrigins,
  createCorsOptions,
} = require('../../../src/lib/corsConfig');
const { createApp } = require('../../../src/app');

describe('CORS config & trust proxy for Render/Vercel deployment', () => {
  describe('normalizeOrigin', () => {
    test('trims whitespace and trailing slashes', () => {
      expect(normalizeOrigin('  https://bluemoon-fe.vercel.app///  ')).toBe(
        'https://bluemoon-fe.vercel.app'
      );
      expect(normalizeOrigin(null)).toBe('');
    });
  });

  describe('parseAllowedOrigins', () => {
    test('defaults to localhost:5173 when env vars are empty or wildcard only', () => {
      expect(parseAllowedOrigins({})).toEqual([DEFAULT_FRONTEND_ORIGIN]);
      expect(parseAllowedOrigins({ corsOrigins: ' * ,   ', frontendUrl: '*' })).toEqual([
        DEFAULT_FRONTEND_ORIGIN,
      ]);
    });

    test('parses comma-separated CORS_ORIGINS, merges FRONTEND_URL, deduplicates and strips wildcard', () => {
      const allowed = parseAllowedOrigins({
        corsOrigins:
          'http://localhost:5173/, *, https://bluemoon-fe.vercel.app, https://bluemoon-fe-preview.vercel.app/',
        frontendUrl: 'https://bluemoon-fe.vercel.app/',
      });

      expect(allowed).toEqual([
        'http://localhost:5173',
        'https://bluemoon-fe.vercel.app',
        'https://bluemoon-fe-preview.vercel.app',
      ]);
    });
  });

  describe('createCorsOptions', () => {
    test('allows missing Origin, allows whitelisted origins (ignoring trailing slash), denies unlisted origins', () => {
      const options = createCorsOptions({
        CORS_ORIGINS: 'http://localhost:5173,https://bluemoon-fe.vercel.app',
      });

      expect(options.credentials).toBe(true);

      const cbNoOrigin = jest.fn();
      options.origin(undefined, cbNoOrigin);
      expect(cbNoOrigin).toHaveBeenCalledWith(null, true);

      const cbAllowed = jest.fn();
      options.origin('https://bluemoon-fe.vercel.app/', cbAllowed);
      expect(cbAllowed).toHaveBeenCalledWith(null, true);

      const cbDenied = jest.fn();
      options.origin('https://evil.example.com', cbDenied);
      expect(cbDenied).toHaveBeenCalledWith(null, false);
    });
  });

  describe('createApp integration', () => {
    const originalCorsOrigins = process.env.CORS_ORIGINS;
    const originalFrontendUrl = process.env.FRONTEND_URL;

    afterEach(() => {
      if (originalCorsOrigins === undefined) {
        delete process.env.CORS_ORIGINS;
      } else {
        process.env.CORS_ORIGINS = originalCorsOrigins;
      }
      if (originalFrontendUrl === undefined) {
        delete process.env.FRONTEND_URL;
      } else {
        process.env.FRONTEND_URL = originalFrontendUrl;
      }
    });

    test('sets trust proxy = 1 and enforces CORS whitelist headers with credentials', async () => {
      process.env.CORS_ORIGINS = 'https://bluemoon-fe.vercel.app,http://localhost:5173';
      const app = createApp();

      expect(app.get('trust proxy')).toBe(1);

      const allowedRes = await request(app)
        .get('/api/unknown-cors-probe')
        .set('Origin', 'https://bluemoon-fe.vercel.app');
      expect(allowedRes.headers['access-control-allow-origin']).toBe(
        'https://bluemoon-fe.vercel.app'
      );
      expect(allowedRes.headers['access-control-allow-credentials']).toBe('true');

      const deniedRes = await request(app)
        .get('/api/unknown-cors-probe')
        .set('Origin', 'https://unauthorized.example.com');
      expect(deniedRes.headers['access-control-allow-origin']).toBeUndefined();
    });
  });
});
