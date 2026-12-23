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

const ID_ORDER = '11111111-1111-4111-a111-111111111111';
const ID_SESSION = '33333333-3333-4333-a333-333333333333';
const ID_PAYMENT_METHOD = '44444444-4444-4444-a444-444444444444';
const ID_SALE = '55555555-5555-4555-a555-555555555555';

describe('Sales routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/sales requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/sales');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/sales returns 200 with the rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([]);

    const res = await requestWithHeaders(server, 'GET', '/api/v1/sales', undefined, authHeader());

    expect(res.status).toBe(200);
  });

  it('GET /api/v1/sales returns 400 when limit is not a string (DTO validation forbidNonWhitelisted)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/sales?unknownField=1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/sales returns 400 when payments is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/sales',
      { idOrder: ID_ORDER, idCashRegisterSession: ID_SESSION },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/sales returns 200 on success, taking idUser from the JWT (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]).mockResolvedValueOnce([
      {
        o_id_sale: ID_SALE,
        o_sales_code: 'V-20261222120000',
        o_change_due: 0,
        o_id_fiscal_invoice: null,
        o_invoice_number: null,
      },
    ]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/sales',
      {
        idOrder: ID_ORDER,
        idCashRegisterSession: ID_SESSION,
        payments: [{ idPaymentMethod: ID_PAYMENT_METHOD, amount: 100 }],
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM sales.ps_register_sale($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
      [
        ID_ORDER,
        'u-1',
        ID_SESSION,
        JSON.stringify([
          { id_payment_method: ID_PAYMENT_METHOD, amount: 100, amount_tendered: null, reference: null },
        ]),
        null,
        null,
        null,
        null,
        null,
        null,
      ],
    );
  });

  it('POST /api/v1/sales returns 400 (not 401) when the order no longer admits payment (P0001)', async () => {
    const pgError = new Error('La orden ya no admite cobro en su estado actual.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/sales',
      {
        idOrder: ID_ORDER,
        idCashRegisterSession: ID_SESSION,
        payments: [{ idPaymentMethod: ID_PAYMENT_METHOD, amount: 100 }],
      },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'La orden ya no admite cobro en su estado actual.',
    });
  });

  it(`GET /api/v1/sales/${ID_SALE} returns 200 with the full sale json`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: { id_sale: ID_SALE } }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/sales/${ID_SALE}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it(`GET /api/v1/sales/${ID_SALE} returns 400 when the sale does not exist (P0001)`, async () => {
    const pgError = new Error('La venta seleccionada no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/sales/${ID_SALE}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
  });
});
