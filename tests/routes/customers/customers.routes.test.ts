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

/** Same `requestWithHeaders` convention established in purchaseOrders routes tests. */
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

const ID_CUSTOMER = '11111111-1111-4111-a111-111111111111';

describe('Customers core routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/customers requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/customers');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/customers returns 200 with the filtered rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_customer: ID_CUSTOMER,
          code: 'ctjp00001',
          full_name: 'Juan Perez',
          rtn_dni: null,
          phone: '99999999',
          email: null,
          active_status: true,
          total_count: '1',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/customers',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it('GET /api/v1/customers/default returns 200 with the default customer id (literal route, not swallowed by :id)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'default-c-1' }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/customers/default',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT customers.fn_get_default_customer_id() AS result',
    );
    const body = res.body as { data: unknown };
    expect(body.data).toEqual({ id_customer: 'default-c-1' });
  });

  it('GET /api/v1/customers/by-phone/99999999 returns 200 with the customer when authenticated', async () => {
    const full = { id_customer: ID_CUSTOMER, code: 'ctjp00001' };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: full }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/customers/by-phone/99999999',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT customers.fn_get_customer_by_phone($1) AS result',
      ['99999999'],
    );
  });

  it(`GET /api/v1/customers/${ID_CUSTOMER} returns 200 with the full customer when authenticated`, async () => {
    const full = { id_customer: ID_CUSTOMER, code: 'ctjp00001', addresses: [] };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: full }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/customers/${ID_CUSTOMER}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { data: unknown };
    expect(body.data).toEqual(full);
  });

  it('POST /api/v1/customers returns 400 when a required field is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/customers',
      { firstSurname: 'Perez', phone: '99999999', address: 'Col. Centro' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/customers returns 200 on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_customer: ID_CUSTOMER, o_code: 'ctjp00001' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/customers',
      { firstName: 'Juan', firstSurname: 'Perez', phone: '99999999', address: 'Col. Centro' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM customers.ps_create_customer($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
      ['Juan', 'Perez', '99999999', 'Col. Centro', null, null, null, null, null, null, null],
    );
  });

  it(`PATCH /api/v1/customers/${ID_CUSTOMER} returns 400 (not 401) when the customer does not exist (P0001)`, async () => {
    const pgError = new Error('El cliente seleccionado no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/customers/${ID_CUSTOMER}`,
      { phone: '88888888' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El cliente seleccionado no existe.',
    });
  });

  it(`PATCH /api/v1/customers/${ID_CUSTOMER}/status returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_CUSTOMER }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/customers/${ID_CUSTOMER}/status`,
      { activeStatus: false },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT customers.ps_toggle_customer_status($1, $2) AS result',
      [ID_CUSTOMER, false],
    );
  });

  it(`PATCH /api/v1/customers/${ID_CUSTOMER}/status returns 400 when activeStatus is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/customers/${ID_CUSTOMER}/status`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it(`DELETE /api/v1/customers/${ID_CUSTOMER} returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_CUSTOMER }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      `/api/v1/customers/${ID_CUSTOMER}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT customers.ps_delete_customer($1) AS result',
      [ID_CUSTOMER],
    );
  });

  it(`DELETE /api/v1/customers/${ID_CUSTOMER} requires a Bearer token`, async () => {
    const res = await request(server, 'DELETE', `/api/v1/customers/${ID_CUSTOMER}`);

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
