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
 * extra headers (needed here for Authorization), matching the convention
 * already established in users.routes.test.ts / userSelfService.routes.test.ts.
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

describe('Security roles routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/security/roles requires a Bearer token (no PUBLIC_PATHS entry)', async () => {
    const res = await request(server, 'GET', '/api/v1/security/roles');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/security/roles returns 200 with filtered rows when authenticated', async () => {
    mockedQuery
      // validarJwt's fn_get_user_auth_status call
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      // fn_get_roles_filters
      .mockResolvedValueOnce([
        {
          id_role: 'r-1',
          role_code: 'ADMIN',
          role_name: 'Administrador',
          description: 'Rol con acceso total',
          state: true,
          permission_count: '5',
          user_count: '2',
          created_at: '2026-01-01T00:00:00.000Z',
          total_count: '1',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/roles',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/v1/security/roles/permissions-catalog requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/security/roles/permissions-catalog');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/security/roles/permissions-catalog returns 200 with rows when authenticated (no module filter)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_permission: 'p-1',
          permission_code: 'ROLES_CREATE',
          name_permission: 'Crear roles',
          descriptions: null,
          module: 'ROLES',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/roles/permissions-catalog',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/v1/security/roles/permissions-catalog?module=ROLES returns 200 and forwards the module filter', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_permission: 'p-1',
          permission_code: 'ROLES_CREATE',
          name_permission: 'Crear roles',
          descriptions: null,
          module: 'ROLES',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/roles/permissions-catalog?module=ROLES',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM security.fn_get_permissions_catalog($1)',
      ['ROLES'],
    );
  });

  it('GET /api/v1/security/roles/:id returns 200 with the full role JSON when authenticated', async () => {
    const roleFull = {
      id_role: 'r-1',
      role_code: 'ADMIN',
      role_name: 'Administrador',
      description: 'Rol con acceso total',
      state: true,
      permission_codes: ['ROLES_CREATE'],
    };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: roleFull }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/roles/r-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(roleFull);
  });

  it('GET /api/v1/security/roles/:id returns 400 (not 401) when the role does not exist (P0001)', async () => {
    const pgError = new Error('El rol seleccionado no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/roles/missing',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El rol seleccionado no existe.',
    });
  });

  it('POST /api/v1/security/roles returns 400 and never queries ps_create_role when roleCode/roleName are missing', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/roles',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened, DTO validation
    // blocked before reaching the controller/service.
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/security/roles returns 200 with {o_id_role} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_role: 'r-2' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/roles',
      { roleCode: 'CASHIER', roleName: 'Cajero', permissionCodes: ['SALES_CREATE'] },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_role: 'r-2' });
  });

  it('PATCH /api/v1/security/roles/:id returns 200 with {o_id_role} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_role: 'r-1' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/roles/r-1',
      { roleName: 'Cajero Senior' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_role: 'r-1' });
  });

  it('PATCH /api/v1/security/roles/:id returns 400 when the role does not exist (P0001)', async () => {
    const pgError = new Error('El rol seleccionado no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/roles/missing',
      { roleName: 'Cajero' },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it('DELETE /api/v1/security/roles/:id returns 200 with {o_id_role} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_role: 'r-1' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/security/roles/r-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_role: 'r-1' });
  });

  it('DELETE /api/v1/security/roles/:id requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/security/roles/r-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
