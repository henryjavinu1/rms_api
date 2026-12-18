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

/** Same `requestWithHeaders` convention established in customers/customerTypes routes tests. */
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
const ID_AREA = '22222222-2222-4222-a222-222222222222';
const ID_TABLE = '33333333-3333-4333-a333-333333333333';

describe('Operation tables routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/operation/tables requires a Bearer token', async () => {
    const res = await request(server, 'GET', `/api/v1/operation/tables?idBranch=${ID_BRANCH}`);

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/operation/tables returns 200 with the rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_table: ID_TABLE,
          id_area: ID_AREA,
          area_name: 'Terraza',
          number: 5,
          name: null,
          capacity: 4,
          pos_x: null,
          pos_y: null,
          shape: null,
          status: 'DISPONIBLE',
          id_waiter: null,
          waiter_nick: null,
          id_order: null,
          guests: null,
          total: null,
          opened_at: null,
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/operation/tables?idBranch=${ID_BRANCH}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it('GET /api/v1/operation/tables returns 400 when idBranch is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/operation/tables',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/operation/tables returns 200 on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_TABLE }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/operation/tables',
      { idBranch: ID_BRANCH, idArea: ID_AREA, number: 5, capacity: 4 },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_create_table($1, $2, $3, $4, $5, $6, $7, $8) AS result',
      [ID_BRANCH, ID_AREA, 5, 4, null, null, null, null],
    );
  });

  it('POST /api/v1/operation/tables returns 400 when capacity is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/operation/tables',
      { idBranch: ID_BRANCH, idArea: ID_AREA, number: 5 },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`PATCH /api/v1/operation/tables/${ID_TABLE} returns 400 (not 401) when the table does not exist (P0001)`, async () => {
    const pgError = new Error('La mesa no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/operation/tables/${ID_TABLE}`,
      { capacity: 6 },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'La mesa no existe.',
    });
  });

  it(`DELETE /api/v1/operation/tables/${ID_TABLE} returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Mesa eliminada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      `/api/v1/operation/tables/${ID_TABLE}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_delete_table($1) AS result',
      [ID_TABLE],
    );
  });

  it(`POST /api/v1/operation/tables/${ID_TABLE}/reserve returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_TABLE }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/tables/${ID_TABLE}/reserve`,
      { customerName: 'Juan Pérez', reservationTime: '2026-12-20T19:00:00' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_reserve_table($1, $2, $3) AS result',
      [ID_TABLE, 'Juan Pérez', '2026-12-20T19:00:00'],
    );
  });

  it(`POST /api/v1/operation/tables/${ID_TABLE}/reserve returns 400 when reservationTime is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/tables/${ID_TABLE}/reserve`,
      { customerName: 'Juan Pérez' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/operation/tables/${ID_TABLE}/cancel-reservation returns 400 when not reserved (P0001)`, async () => {
    const pgError = new Error('La mesa no está reservada.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/tables/${ID_TABLE}/cancel-reservation`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it(`POST /api/v1/operation/tables/${ID_TABLE}/mark-clean returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_TABLE }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/tables/${ID_TABLE}/mark-clean`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_mark_table_clean($1) AS result',
      [ID_TABLE],
    );
  });

  it(`PATCH /api/v1/operation/tables/${ID_TABLE}/service returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_TABLE }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/operation/tables/${ID_TABLE}/service`,
      { outOfService: true, reason: 'Mantenimiento' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_set_table_service($1, $2, $3) AS result',
      [ID_TABLE, true, 'Mantenimiento'],
    );
  });

  it(`PATCH /api/v1/operation/tables/${ID_TABLE}/service returns 400 when outOfService is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/operation/tables/${ID_TABLE}/service`,
      { reason: 'Mantenimiento' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`DELETE /api/v1/operation/tables/${ID_TABLE} requires a Bearer token`, async () => {
    const res = await request(server, 'DELETE', `/api/v1/operation/tables/${ID_TABLE}`);

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
