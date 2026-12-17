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

/** Same `requestWithHeaders` convention already established in suppliers.routes.test.ts. */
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

describe('Inventory supplier-bank-accounts routes — JWT-protected + nested :idSupplier param', () => {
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

  it('GET /api/v1/inventory/suppliers/:idSupplier/bank-accounts requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/suppliers/s-1/bank-accounts');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/suppliers/:idSupplier/bank-accounts returns 200 with the rows for that supplier', async () => {
    const rows = [
      {
        id_account: 'a-1',
        bank_name: 'Banco Atlantida',
        account_number: '123456',
        account_type: 'AHORRO',
        currency: 'HNL',
        is_primary: true,
      },
    ];
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce(rows);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/suppliers/s-1/bank-accounts',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(rows);
    expect(mockedQuery).toHaveBeenLastCalledWith(
      'SELECT * FROM inventory.fn_get_supplier_bank_accounts($1)',
      ['s-1'],
    );
  });

  it('POST /api/v1/inventory/suppliers/:idSupplier/bank-accounts requires a Bearer token', async () => {
    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/suppliers/s-1/bank-accounts',
      { bankName: 'Banco Atlantida', accountNumber: '123456' },
      {},
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('POST /api/v1/inventory/suppliers/:idSupplier/bank-accounts responds 400 when accountNumber is missing (validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/suppliers/s-1/bank-accounts',
      { bankName: 'Banco Atlantida' },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it('POST /api/v1/inventory/suppliers/:idSupplier/bank-accounts returns 200 with the created account id for that idSupplier', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'a-1' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/suppliers/s-1/bank-accounts',
      { bankName: 'Banco Atlantida', accountNumber: '123456' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual('a-1');
    expect(mockedQuery).toHaveBeenLastCalledWith(
      'SELECT inventory.ps_create_supplier_bank_account($1, $2, $3, $4, $5, $6) AS result',
      ['s-1', 'Banco Atlantida', '123456', null, null, false],
    );
  });

  it('POST /api/v1/inventory/suppliers/:idSupplier/bank-accounts responds 400 when the supplier does not exist (P0001)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(Object.assign(new Error('El proveedor no existe.'), { code: 'P0001' }));

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/suppliers/missing/bank-accounts',
      { bankName: 'Banco Atlantida', accountNumber: '123456' },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it('PATCH /api/v1/inventory/suppliers/:idSupplier/bank-accounts/:idAccount returns 200 with the confirmation message', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Cuenta bancaria actualizada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/suppliers/s-1/bank-accounts/a-1',
      { isPrimary: true },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual('Cuenta bancaria actualizada correctamente.');
    expect(mockedQuery).toHaveBeenLastCalledWith(
      'SELECT inventory.ps_update_supplier_bank_account($1, $2, $3, $4, $5, $6) AS result',
      ['a-1', null, null, null, null, true],
    );
  });

  it('PATCH /api/v1/inventory/suppliers/:idSupplier/bank-accounts/:idAccount requires a Bearer token', async () => {
    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/suppliers/s-1/bank-accounts/a-1',
      { isPrimary: true },
      {},
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('DELETE /api/v1/inventory/suppliers/:idSupplier/bank-accounts/:idAccount returns 200 with the confirmation message', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Cuenta bancaria eliminada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/inventory/suppliers/s-1/bank-accounts/a-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual('Cuenta bancaria eliminada correctamente.');
    expect(mockedQuery).toHaveBeenLastCalledWith(
      'SELECT inventory.ps_delete_supplier_bank_account($1) AS result',
      ['a-1'],
    );
  });

  it('DELETE /api/v1/inventory/suppliers/:idSupplier/bank-accounts/:idAccount requires a Bearer token', async () => {
    const res = await request(
      server,
      'DELETE',
      '/api/v1/inventory/suppliers/s-1/bank-accounts/a-1',
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
