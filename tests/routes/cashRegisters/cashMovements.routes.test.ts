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

const ID_SESSION = '55555555-5555-4555-a555-555555555555';
const ID_MOVEMENT = '99999999-9999-4999-a999-999999999999';

describe('Cash movements routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/cash-registers/movements requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/cash-registers/movements');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/cash-registers/movements returns 200 with the rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/cash-registers/movements',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it('GET /api/v1/cash-registers/movements returns 400 when type is invalid (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/cash-registers/movements?type=INVALIDO',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/cash-registers/movements returns 400 when descriptions is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/cash-registers/movements',
      { type: 'EGRESO', amount: 100 },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/cash-registers/movements returns 200 on success, taking idUser from the JWT (not the body)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_MOVEMENT }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/cash-registers/movements',
      {
        type: 'EGRESO',
        amount: 50000,
        descriptions: 'Compra de insumos',
        idCashRegisterSession: ID_SESSION,
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT cash_registers.ps_create_cash_movement($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) AS result',
      ['u-1', 'EGRESO', 50000, 'Compra de insumos', ID_SESSION, null, null, null, null, null, null],
    );
  });

  it('POST /api/v1/cash-registers/movements returns 400 (not 401) when the cash register is not open (P0001)', async () => {
    const pgError = new Error('La caja no está abierta.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/cash-registers/movements',
      {
        type: 'EGRESO',
        amount: 50000,
        descriptions: 'Compra de insumos',
        idCashRegisterSession: ID_SESSION,
      },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'La caja no está abierta.',
    });
  });

  it(`POST /api/v1/cash-registers/movements/${ID_MOVEMENT}/annul returns 400 when reason is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/cash-registers/movements/${ID_MOVEMENT}/annul`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/cash-registers/movements/${ID_MOVEMENT}/annul returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Movimiento anulado correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/cash-registers/movements/${ID_MOVEMENT}/annul`,
      { reason: 'Monto incorrecto' },
      authHeader(),
    );

    expect(res.status).toBe(200);
  });
});
