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

/** Same `requestWithHeaders` convention already established in supplierContacts.routes.test.ts. */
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

describe('Customers customer-addresses routes — JWT-protected + nested :idCustomer param', () => {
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

  it('GET /api/v1/customers/:idCustomer/addresses requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/customers/c-1/addresses');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/customers/:idCustomer/addresses returns 200 with the rows for that customer', async () => {
    const rows = [
      { id_customer_address: 'a-1', alias: 'Casa', address: 'Col. Palmira', reference: null, zone: null, is_default: true },
    ];
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce(rows);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/customers/c-1/addresses',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(rows);
    expect(mockedQuery).toHaveBeenLastCalledWith(
      'SELECT * FROM customers.fn_get_customer_addresses($1)',
      ['c-1'],
    );
  });

  it('POST /api/v1/customers/:idCustomer/addresses requires a Bearer token', async () => {
    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/customers/c-1/addresses',
      { alias: 'Casa', address: 'Col. Palmira' },
      {},
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('POST /api/v1/customers/:idCustomer/addresses responds 400 when address is missing (validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/customers/c-1/addresses',
      { alias: 'Casa' },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it('POST /api/v1/customers/:idCustomer/addresses returns 200 with the created address id for that idCustomer', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'a-1' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/customers/c-1/addresses',
      { alias: 'Casa', address: 'Col. Palmira' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual('a-1');
    expect(mockedQuery).toHaveBeenLastCalledWith(
      'SELECT customers.ps_create_customer_address($1, $2, $3, $4, $5, $6) AS result',
      ['c-1', 'Casa', 'Col. Palmira', null, null, false],
    );
  });

  it('POST /api/v1/customers/:idCustomer/addresses responds 400 when the customer does not exist (P0001)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(
        Object.assign(new Error('El cliente seleccionado no existe.'), { code: 'P0001' }),
      );

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/customers/missing/addresses',
      { alias: 'Casa', address: 'Col. Palmira' },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it('PATCH /api/v1/customers/:idCustomer/addresses/:idAddress returns 200 with the updated address id', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'a-1' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/customers/c-1/addresses/a-1',
      { zone: 'Zona Viva' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual('a-1');
    expect(mockedQuery).toHaveBeenLastCalledWith(
      'SELECT customers.ps_update_customer_address($1, $2, $3, $4, $5, $6) AS result',
      ['a-1', null, null, null, 'Zona Viva', null],
    );
  });

  it('PATCH /api/v1/customers/:idCustomer/addresses/:idAddress requires a Bearer token', async () => {
    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/customers/c-1/addresses/a-1',
      { zone: 'Zona Viva' },
      {},
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('DELETE /api/v1/customers/:idCustomer/addresses/:idAddress returns 200 with the confirmation message', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Dirección eliminada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/customers/c-1/addresses/a-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual('Dirección eliminada correctamente.');
    expect(mockedQuery).toHaveBeenLastCalledWith(
      'SELECT customers.ps_delete_customer_address($1) AS result',
      ['a-1'],
    );
  });

  it('DELETE /api/v1/customers/:idCustomer/addresses/:idAddress requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/customers/c-1/addresses/a-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
