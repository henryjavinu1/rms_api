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

/** Same `requestWithHeaders` convention established in cashRegisters routes tests (PR 1). */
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

const ID_CASH_REGISTER = '22222222-2222-4222-a222-222222222222';
const ID_SESSION = '55555555-5555-4555-a555-555555555555';

describe('Cash register sessions routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/cash-registers/sessions/active/:idCashRegister requires a Bearer token', async () => {
    const res = await request(
      server,
      'GET',
      `/api/v1/cash-registers/sessions/active/${ID_CASH_REGISTER}`,
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/cash-registers/sessions/active/:idCashRegister returns 200 when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_cash_register_session: ID_SESSION,
          id_user: 'u-1',
          nick_name: 'henry',
          opened_at: '2026-12-01T08:00:00.000Z',
          opening_amount: 100,
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/cash-registers/sessions/active/${ID_CASH_REGISTER}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it('GET /api/v1/cash-registers/sessions returns 200 with the rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/cash-registers/sessions',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it('GET /api/v1/cash-registers/sessions returns 400 when idCashRegister is not a UUID (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/cash-registers/sessions?idCashRegister=not-a-uuid',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/cash-registers/sessions returns 400 when openingAmount is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/cash-registers/sessions',
      { idCashRegister: ID_CASH_REGISTER },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/cash-registers/sessions returns 200 on success, taking idUser from the JWT (not the body)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_SESSION }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/cash-registers/sessions',
      { idCashRegister: ID_CASH_REGISTER, openingAmount: 100 },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT cash_registers.ps_open_cash_register_session($1, $2, $3, $4) AS result',
      [ID_CASH_REGISTER, 'u-1', 100, null],
    );
  });

  it(`GET /api/v1/cash-registers/sessions/${ID_SESSION}/expected-amount returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 350.75 }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/cash-registers/sessions/${ID_SESSION}/expected-amount`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      status: 200,
      data: { expected_amount: 350.75 },
    });
  });

  it(`GET /api/v1/cash-registers/sessions/${ID_SESSION}/pending-before-close returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/cash-registers/sessions/${ID_SESSION}/pending-before-close`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it(`POST /api/v1/cash-registers/sessions/${ID_SESSION}/close returns 400 (not 401) when there are pending orders (P0001)`, async () => {
    const pgError = new Error(
      'No se puede cerrar la caja: hay 1 orden(es) con pago parcial o domicilios sin liquidar.',
    ) as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/cash-registers/sessions/${ID_SESSION}/close`,
      { closingAmount: 200 },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'No se puede cerrar la caja: hay 1 orden(es) con pago parcial o domicilios sin liquidar.',
    });
  });

  it(`POST /api/v1/cash-registers/sessions/${ID_SESSION}/close returns 400 when closingAmount is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/cash-registers/sessions/${ID_SESSION}/close`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/cash-registers/sessions/${ID_SESSION}/force-close returns 200 on success, taking adminUser from the JWT (not the body)`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Sesión cerrada de forma forzada.' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/cash-registers/sessions/${ID_SESSION}/force-close`,
      { closingAmount: 50, reason: 'Empleado no se presentó' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT cash_registers.ps_force_close_session($1, $2, $3, $4) AS result',
      [ID_SESSION, 50, 'Empleado no se presentó', 'u-1'],
    );
  });

  it(`POST /api/v1/cash-registers/sessions/${ID_SESSION}/force-close returns 400 when reason is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/cash-registers/sessions/${ID_SESSION}/force-close`,
      { closingAmount: 50 },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`GET /api/v1/cash-registers/sessions/${ID_SESSION}/movements-detail returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/cash-registers/sessions/${ID_SESSION}/movements-detail`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it(`GET /api/v1/cash-registers/sessions/${ID_SESSION}/sales-by-payment-method returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/cash-registers/sessions/${ID_SESSION}/sales-by-payment-method`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it(`GET /api/v1/cash-registers/sessions/${ID_SESSION}/sales-by-payment-method requires a Bearer token`, async () => {
    const res = await request(
      server,
      'GET',
      `/api/v1/cash-registers/sessions/${ID_SESSION}/sales-by-payment-method`,
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
