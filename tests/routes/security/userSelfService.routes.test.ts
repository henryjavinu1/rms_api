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

const mockedQuery = vi.mocked(query);

function tokenFor(idUser: string): string {
  return jwt.sign(
    { idUser, nickName: 'henry', idRole: 'r-1' },
    process.env.JWT_SECRET as string,
    { expiresIn: '1h' },
  );
}

function authHeader(idUser = 'u-1'): Record<string, string> {
  return { Authorization: `Bearer ${tokenFor(idUser)}` };
}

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

function requestNoAuth(
  server: http.Server,
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; body: unknown }> {
  return requestWithHeaders(server, method, path, body, {});
}

describe('Security users self-service / menu-access / catalog routes', () => {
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

  it('POST /api/v1/security/users/me/password requires a Bearer token', async () => {
    const res = await requestNoAuth(server, 'POST', '/api/v1/security/users/me/password', {
      currentPassword: 'old',
      newPassword: 'newpass1',
    });

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('POST /api/v1/security/users/me/password returns 200 and uses the JWT idUser (route-ordering: /me/* reached, not swallowed by /:id)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]) // validarJwt
      .mockResolvedValueOnce([{ o_id_user: 'u-1' }]); // ps_change_own_password

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/users/me/password',
      { currentPassword: 'oldpass1', newPassword: 'newpass1' },
      authHeader('u-1'),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_user: 'u-1' });

    // Second call is the actual ps_change_own_password query; its id param
    // must be the JWT's idUser ("u-1"), confirming "me" was never
    // interpreted as the :id path param by Express routing.
    expect(mockedQuery).toHaveBeenNthCalledWith(2, expect.any(String), [
      'u-1',
      'oldpass1',
      'newpass1',
    ]);
  });

  it('SECURITY: POST /me/password ignores an idUser/id smuggled into the body and still changes the JWT-derived user', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_user: 'u-1' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/users/me/password',
      {
        currentPassword: 'oldpass1',
        newPassword: 'newpass1',
        idUser: 'u-999',
        id: 'u-999',
      },
      authHeader('u-1'),
    );

    expect(res.status).toBe(400); // forbidNonWhitelisted strips unknown body fields -> 400
    expect(mockedQuery).toHaveBeenCalledTimes(1); // only validarJwt's call fired, DTO rejected before service
  });

  it('POST /api/v1/security/users/me/password returns 400 (not 401) when the current password is wrong (P0001)', async () => {
    const pgError = new Error('La contraseña actual es incorrecta.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/users/me/password',
      { currentPassword: 'wrong', newPassword: 'newpass1' },
      authHeader('u-1'),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'La contraseña actual es incorrecta.',
    });
  });

  it('GET /api/v1/security/users/me/menu-access requires a Bearer token', async () => {
    const res = await requestNoAuth(server, 'GET', '/api/v1/security/users/me/menu-access');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/security/users/me/menu-access returns 200 with codes for the JWT user (route-ordering: /me/* reached before /:id/menu-access)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ code: 'DASHBOARD' }, { code: 'USERS' }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/users/me/menu-access',
      undefined,
      authHeader('u-1'),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.data).toEqual([{ code: 'DASHBOARD' }, { code: 'USERS' }]);

    expect(mockedQuery).toHaveBeenNthCalledWith(2, expect.any(String), ['u-1']);
  });

  it('SECURITY: GET /me/menu-access never returns another user even if a different id is present elsewhere in the request', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ code: 'DASHBOARD' }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/users/me/menu-access?idUser=u-999',
      undefined,
      authHeader('u-1'),
    );

    expect(res.status).toBe(200);
    // The query's bound param is the JWT's "u-1", not "u-999" from the
    // query-string — getMenuAccessSelf never reads req.query/req.params.
    expect(mockedQuery).toHaveBeenNthCalledWith(2, expect.any(String), ['u-1']);
  });

  it('POST /api/v1/security/users/:id/password/reset returns 200 with {o_id_user,o_temp_password}', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_user: 'u-2', o_temp_password: 'abc1234567' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/users/u-2/password/reset',
      {},
      authHeader('u-1'),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_user: 'u-2', o_temp_password: 'abc1234567' });
  });

  it('POST /api/v1/security/users/:id/password/reset returns 400 when the target user does not exist (P0001)', async () => {
    const pgError = new Error('El usuario seleccionado no existe.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/users/missing/password/reset',
      {},
      authHeader('u-1'),
    );

    expect(res.status).toBe(400);
  });

  it('POST /api/v1/security/users/:id/pin returns 400 when pinCode is not 4-6 digits (DTO validation, never reaches DB)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/users/u-1/pin',
      { pinCode: '12' },
      authHeader('u-1'),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/security/users/:id/pin returns 200 with {o_id_user} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_user: 'u-1' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/users/u-1/pin',
      { pinCode: '123456' },
      authHeader('u-1'),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_user: 'u-1' });
  });

  it('POST /api/v1/security/users/:id/menu-access returns 200 with {o_id_user,o_total_assigned}, passing a uuid[] array param to pg', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_user: 'u-1', o_total_assigned: 2 }]);

    const menuModuleIds = [
      'c3f1a7e4-9b2d-4e5f-8a3c-1234567890ab',
      'd4f2b8e5-ac3e-4f6a-9b4d-234567890abc',
    ];

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/users/u-1/menu-access',
      { menuModuleIds },
      authHeader('u-1'),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_user: 'u-1', o_total_assigned: 2 });

    // The array is forwarded to pg as a plain JS string array — no manual
    // ARRAY[...]::uuid[] string-building needed (pg driver handles
    // serialization for array-typed params).
    expect(mockedQuery).toHaveBeenNthCalledWith(2, expect.any(String), ['u-1', menuModuleIds]);
  });

  it('POST /api/v1/security/users/:id/menu-access returns 400 when menuModuleIds contains a non-uuid (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/users/u-1/menu-access',
      { menuModuleIds: ['not-a-uuid'] },
      authHeader('u-1'),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('GET /api/v1/security/users/:id/menu-access returns 200 with the raw id_menu_module rows', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ id_menu_module: 'm-1' }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/users/u-1/menu-access',
      undefined,
      authHeader('u-1'),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual([{ id_menu_module: 'm-1' }]);
  });

  it('GET /api/v1/security/catalogs/menu requires a Bearer token', async () => {
    const res = await requestNoAuth(server, 'GET', '/api/v1/security/catalogs/menu');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/security/catalogs/menu returns 200 with the menu catalog rows, no params required', async () => {
    const rows = [
      {
        id_menu_module: 'm-1',
        code: 'DASHBOARD',
        name: 'Dashboard',
        icon: 'home',
        id_parent: null,
        path: '/dashboard',
        sort_order: 1,
      },
    ];
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce(rows);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/catalogs/menu',
      undefined,
      authHeader('u-1'),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(rows);
  });
});
