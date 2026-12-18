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

/** Same `requestWithHeaders` convention established in operation/areas routes tests. */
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

const ID_BRANCH = '11111111-1111-4111-a111-111111111111';
const ID_CASH_REGISTER = '22222222-2222-4222-a222-222222222222';
const ID_USER = '33333333-3333-4333-a333-333333333333';

describe('Cash registers routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/cash-registers requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/cash-registers');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/cash-registers returns 200 with the rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_cash_register: ID_CASH_REGISTER,
          name: 'Caja 1',
          id_branch: ID_BRANCH,
          arqueo_obligatorio: false,
          is_active: true,
          has_open_session: false,
        },
      ]);

    const res = await requestWithHeaders(server, 'GET', '/api/v1/cash-registers', undefined, authHeader());

    expect(res.status).toBe(200);
  });

  it('GET /api/v1/cash-registers returns 400 when idBranch is not a UUID (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/cash-registers?idBranch=not-a-uuid',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/cash-registers returns 400 when name is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/cash-registers',
      { idBranch: ID_BRANCH },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/cash-registers returns 200 on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_CASH_REGISTER }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/cash-registers',
      { idBranch: ID_BRANCH, name: 'Caja 1' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT cash_registers.ps_create_cash_register($1, $2, $3, $4) AS result',
      [ID_BRANCH, 'Caja 1', null, null],
    );
  });

  it(`PATCH /api/v1/cash-registers/${ID_CASH_REGISTER} returns 400 (not 401) when the cash register does not exist (P0001)`, async () => {
    const pgError = new Error('La caja no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/cash-registers/${ID_CASH_REGISTER}`,
      { isActive: false },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'La caja no existe.',
    });
  });

  it(`DELETE /api/v1/cash-registers/${ID_CASH_REGISTER} returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Caja eliminada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      `/api/v1/cash-registers/${ID_CASH_REGISTER}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT cash_registers.ps_delete_cash_register($1) AS result',
      [ID_CASH_REGISTER],
    );
  });

  it(`DELETE /api/v1/cash-registers/${ID_CASH_REGISTER} requires a Bearer token`, async () => {
    const res = await request(server, 'DELETE', `/api/v1/cash-registers/${ID_CASH_REGISTER}`);

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it(`POST /api/v1/cash-registers/${ID_CASH_REGISTER}/assign-user returns 200, taking assignedBy from the JWT (not the body)`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'aaaa-id' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/cash-registers/${ID_CASH_REGISTER}/assign-user`,
      { idUser: ID_USER },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT cash_registers.ps_assign_cash_register_user($1, $2, $3, $4) AS result',
      [ID_CASH_REGISTER, ID_USER, 'u-1', null],
    );
  });

  it(`POST /api/v1/cash-registers/${ID_CASH_REGISTER}/assign-user returns 400 when idUser is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/cash-registers/${ID_CASH_REGISTER}/assign-user`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });
});
