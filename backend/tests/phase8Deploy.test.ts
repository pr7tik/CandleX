import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { env, isValidProductionJwtSecret } from '../src/config/env.js';

let server: http.Server;
let baseUrl = '';

describe('Phase 8 Production & Deployment Readiness', () => {
  before(async () => {
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind ephemeral port for Phase 8 tests');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('serves GET / status metadata alongside /api/health', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { service: string; status: string; health: string };
    assert.equal(body.service, 'candlex-backend');
    assert.equal(body.status, 'ok');
    assert.equal(body.health, '/api/health');
  });

  it('parses allowedOrigins and DATABASE_SSL configuration cleanly', () => {
    assert.ok(Array.isArray(env.allowedOrigins));
    assert.ok(env.allowedOrigins.length >= 1);
    assert.ok(env.DATABASE_SSL === 'auto' || typeof env.DATABASE_SSL === 'boolean');
  });

  it('rejects weak or placeholder JWT secrets for production mode', () => {
    assert.equal(isValidProductionJwtSecret('short'), false);
    assert.equal(
      isValidProductionJwtSecret('candlex-dev-secret-change-in-production-min-32-chars'),
      false,
    );
    assert.equal(
      isValidProductionJwtSecret('replace-with-a-long-random-secret-at-least-32-chars'),
      false,
    );
    assert.equal(
      isValidProductionJwtSecret('a8f5f167f44f4964e6c998dee827110c9d3a4b5c6e7f8091'),
      true,
    );
  });
});
