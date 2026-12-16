import http from 'node:http';
import jwt from 'jsonwebtoken';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

process.env.DB_HOST = process.env.DB_HOST ?? 'localhost';
process.env.DB_NAME = process.env.DB_NAME ?? 'test_db';
process.env.DB_USER = process.env.DB_USER ?? 'test_user';
process.env.DB_PASSWORD = process.env.DB_PASSWORD ?? 'test_password';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test_secret';
process.env.PORT = process.env.PORT ?? '0';

vi.mock('@/helpers/db.helper', () => ({
  query: vi.fn(),
}));

import { query } from '@/helpers/db.helper';
import { Server } from '@/index';
import { request } from '../../helpers/httpRequest';

const mockedQuery = vi.mocked(query);

function authHeader(): Record<string, string> {
  const token = jwt.sign(
    { idUser: 'u-1', nickName: 'henry', idRole: 'r-1' },
    process.env.JWT_SECRET as string,
    { expiresIn: '1h' },
  );
  return { Authorization: `Bearer ${token}` };
}

/**
 * Local variant of tests/helpers/httpRequest.ts request() that accepts
 * extra headers (needed here for Authorization) without modifying the
 * shared helper's signature used by auth.routes.test.ts.
 */
function requestWithHeaders(
  server: http.Server,
  method: string,
  path: string,
  body: unknown,
  headers: Record<string, string>,
): Promise<{ status: number; body: unknown }> {
  return new Promise((resolve, reject) => {
    const address = server.address();
    if (address === null || typeof address === 'string') {
      reject(new Error('Server is not listening on a network port'));
      return;
    }

    const payload = body === undefined ? undefined : JSON.stringify(body);

    const req = http.request(
      {
        host: '127.0.0.1',
        port: address.port,
        path,
        method,
        headers: {
          ...headers,
          ...(payload === undefined
            ? {}
            : {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
              }),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let parsedBody: unknown = null;
          try {
            parsedBody = raw.length > 0 ? JSON.parse(raw) : null;
          } catch {
            parsedBody = raw;
          }
          resolve({ status: res.statusCode ?? 0, body: parsedBody });
        });
      },
    );

    req.on('error', reject);
    if (payload !== undefined) {
      req.write(payload);
    }
    req.end();
  });
}

describe('Security users routes — JWT-protected + validation', () => {
  let server: http.Server;

  beforeAll(() => {
    const instance = new Server();
    server = instance.app.listen(0);
  });

  afterAll(() => {
    server.close();
  });

  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('GET /api/v1/security/users requires a Bearer token (no PUBLIC_PATHS entry)', async () => {
    const res = await request(server, 'GET', '/api/v1/security/users');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/security/users returns 200 with filtered rows when authenticated', async () => {
    mockedQuery
      // validarJwt's fn_get_user_auth_status call
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      // fn_get_users_filters
      .mockResolvedValueOnce([
        {
          id_user: 'u-1',
          nick_name: 'henry',
          id_employee: 'e-1',
          employee_full_name: 'Henry Dev',
          id_role: 'r-1',
          role_name: 'ADMIN',
          is_active: true,
          state: 'ACTIVO',
          first_login: false,
          created_at: '2026-01-01T00:00:00.000Z',
          total_count: '1',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/users',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/v1/security/users/:id returns 200 with the full user JSON when authenticated', async () => {
    const userFull = {
      id_user: 'u-1',
      nick_name: 'henry',
      id_employee: 'e-1',
      employee_full_name: 'Henry Dev',
      id_role: 'r-1',
      role_name: 'ADMIN',
      is_active: true,
      state: 'ACTIVO',
      first_login: false,
      has_pin: false,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: userFull }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/users/u-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(userFull);
  });

  it('GET /api/v1/security/users/:id returns 400 (not 401) when the user does not exist (P0001)', async () => {
    const pgError = new Error('El usuario seleccionado no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/users/missing',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El usuario seleccionado no existe.',
    });
  });

  it('POST /api/v1/security/users returns 400 and never queries ps_create_user when idEmployee/idRole are missing', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/users',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened, DTO validation
    // blocked before reaching the controller/service.
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/security/users returns 200 with {o_id_user,o_nick_name,o_temp_password} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_user: 'u-2', o_nick_name: 'hdev', o_temp_password: 'abc123' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/users',
      {
        idEmployee: 'c3f1a7e4-9b2d-4e5f-8a3c-1234567890ab',
        idRole: 'd4f2b8e5-ac3e-4f6a-9b4d-234567890abc',
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_user: 'u-2', o_nick_name: 'hdev', o_temp_password: 'abc123' });
  });

  it('PATCH /api/v1/security/users/:id/state returns 400 when state is not one of ACTIVO|INACTIVO|BLOQUEADO (DTO validation, never reaches DB)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/users/u-1/state',
      { state: 'BOGUS' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('PATCH /api/v1/security/users/:id/state returns 200 with {o_id_user,o_state} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_user: 'u-1', o_state: 'BLOQUEADO' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/users/u-1/state',
      { state: 'BLOQUEADO' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_user: 'u-1', o_state: 'BLOQUEADO' });
  });

  it('PATCH /api/v1/security/users/:id/status returns 200 with {o_id_user,o_is_active} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_user: 'u-1', o_is_active: false }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/users/u-1/status',
      { isActive: false },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_user: 'u-1', o_is_active: false });
  });

  it('PATCH /api/v1/security/users/:id/status returns 400 when isActive is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/users/u-1/status',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('PATCH /api/v1/security/users/:id returns 200 with {o_id_user} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_user: 'u-1' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/users/u-1',
      { isActive: true },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_user: 'u-1' });
  });

  it('DELETE /api/v1/security/users/:id returns 200 with {o_id_user} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_user: 'u-1' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/security/users/u-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_user: 'u-1' });
  });

  it('DELETE /api/v1/security/users/:id requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/security/users/u-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
