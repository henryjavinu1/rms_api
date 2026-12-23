import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Required env vars must be present before env.config.ts is imported
// (it throws at import time otherwise). No real DB connection is made
// by these tests — pg.Pool only connects lazily on first query, and
// none of the routes exercised here touch db.helper.query.
process.env.DB_HOST = process.env.DB_HOST ?? 'localhost';
process.env.DB_NAME = process.env.DB_NAME ?? 'test_db';
process.env.DB_USER = process.env.DB_USER ?? 'test_user';
process.env.DB_PASSWORD = process.env.DB_PASSWORD ?? 'test_password';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test_secret';
process.env.PORT = process.env.PORT ?? '0';

import { Server } from '@/index';
import { request } from './helpers/httpRequest';

describe('Server boot and routing', () => {
  let server: http.Server;

  beforeAll(() => {
    const instance = new Server();
    server = instance.app.listen(0);
  });

  afterAll(() => {
    server.close();
  });

  it('boots without throwing and listens on an ephemeral port', () => {
    const address = server.address();
    expect(address).not.toBeNull();
  });

  it('GET /api/v1/health returns 200 with the ok() envelope shape', async () => {
    const res = await request(server, 'GET', '/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      status: 200,
      data: { status: 'up' },
    });
  });

  it('GET /api/v1/unknown-route returns 401 (validarJwt gates everything under /api/v1 except PUBLIC_PATHS, so an unauthenticated request never reaches the 404 handler)', async () => {
    const res = await request(server, 'GET', '/api/v1/unknown-route');

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({
      success: false,
      status: 401,
    });
  });

  it('GET /unknown-outside-prefix returns 404 with the fail() envelope shape', async () => {
    const res = await request(server, 'GET', '/unknown-outside-prefix');

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      success: false,
      status: 404,
    });
  });
});
