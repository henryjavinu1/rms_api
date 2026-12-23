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
 * already established in roles.routes.test.ts / users.routes.test.ts.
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

describe('Security employees routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/security/employees requires a Bearer token (no PUBLIC_PATHS entry)', async () => {
    const res = await request(server, 'GET', '/api/v1/security/employees');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/security/employees returns 200 with filtered rows when authenticated', async () => {
    mockedQuery
      // validarJwt's fn_get_user_auth_status call
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      // fn_get_employees_filters
      .mockResolvedValueOnce([
        {
          id_employee: 'e-1',
          dni: '0801199912345',
          full_name: 'Henry Javier',
          id_branch: 'b-1',
          branch_name: 'Sucursal Centro',
          id_position: 'p-1',
          position_name: 'Cajero',
          phone: '99999999',
          email: 'henry@example.com',
          active_status: true,
          has_user: false,
          created_at: '2026-01-01T00:00:00.000Z',
          total_count: '1',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/employees',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/v1/security/employees/positions requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/security/employees/positions');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/security/employees/positions returns 200 with rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ id_position: 'p-1', name: 'Cajero', description: null }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/employees/positions',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/v1/security/employees/without-user returns 200 with rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { id_employee: 'e-1', full_name: 'Henry Javier', dni: '0801199912345' },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/employees/without-user',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/v1/security/employees/:id returns 200 with the full employee JSON when authenticated', async () => {
    const employeeFull = {
      id_employee: 'e-1',
      id_branch: 'b-1',
      dni: '0801199912345',
      first_name: 'Henry',
      second_name: null,
      first_surname: 'Javier',
      second_surname: null,
      address: 'Col. Centro',
      email: 'henry@example.com',
      phone: '99999999',
      active_status: true,
      id_position: 'p-1',
      position_name: 'Cajero',
      has_user: false,
    };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: employeeFull }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/employees/e-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(employeeFull);
  });

  it('GET /api/v1/security/employees/:id returns 400 (not 401) when the employee does not exist (P0001)', async () => {
    const pgError = new Error('El empleado seleccionado no existe.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/employees/missing',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El empleado seleccionado no existe.',
    });
  });

  it('POST /api/v1/security/employees returns 400 and never queries ps_create_employee when required fields are missing', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/employees',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened, DTO validation
    // blocked before reaching the controller/service.
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/security/employees returns 200 with {o_id_employee} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_employee: 'e-2' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/employees',
      {
        idBranch: '11111111-1111-4111-8111-111111111111',
        dni: '0801199912345',
        firstName: 'Henry',
        firstSurname: 'Javier',
        address: 'Col. Centro',
        email: 'henry@example.com',
        phone: '99999999',
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_employee: 'e-2' });
  });

  it('PATCH /api/v1/security/employees/:id returns 200 with {o_id_employee} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_employee: 'e-1' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/employees/e-1',
      { phone: '88888888' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_employee: 'e-1' });
  });

  it('PATCH /api/v1/security/employees/:id returns 400 when the employee does not exist (P0001)', async () => {
    const pgError = new Error('El empleado seleccionado no existe.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/employees/missing',
      { phone: '88888888' },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it('PATCH /api/v1/security/employees/:id/status returns 200 with {o_id_employee, o_active_status} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_employee: 'e-1', o_active_status: false }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/employees/e-1/status',
      { activeStatus: false },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_employee: 'e-1', o_active_status: false });
  });

  it('PATCH /api/v1/security/employees/:id/status returns 400 when activeStatus is missing', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/employees/e-1/status',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('DELETE /api/v1/security/employees/:id returns 200 with {o_id_employee} on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_employee: 'e-1' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/security/employees/e-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_employee: 'e-1' });
  });

  it('DELETE /api/v1/security/employees/:id requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/security/employees/e-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
