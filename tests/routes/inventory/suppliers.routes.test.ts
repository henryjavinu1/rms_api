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

/** Same `requestWithHeaders` convention already established in categories/physical-take routes tests. */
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

describe('Inventory suppliers routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/inventory/suppliers requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/suppliers');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/suppliers returns 200 with filtered rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_supplier: 's-1',
          name: 'Distribuidora ABC',
          business_name: 'ABC S.A.',
          tax_identifier: '0801-1234-56789',
          phone: null,
          is_active: true,
          total_count: '1',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/suppliers',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/v1/inventory/suppliers/:id requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/suppliers/s-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/suppliers/:id returns 200 with the full nested supplier when authenticated', async () => {
    const full = {
      id_supplier: 's-1',
      name: 'Distribuidora ABC',
      business_name: 'ABC S.A.',
      tax_identifier: '0801-1234-56789',
      entity_type: 'JURIDICA',
      supplier_type: 'LOCAL',
      phone: null,
      email: null,
      address: null,
      contact: null,
      country: null,
      is_active: true,
      contacts: [],
      bank_accounts: [],
    };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: full }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/suppliers/s-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(full);
  });

  it('GET /api/v1/inventory/suppliers/:id returns 400 (not 401) when the supplier does not exist (P0001)', async () => {
    const pgError = new Error('El proveedor seleccionado no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/suppliers/missing',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El proveedor seleccionado no existe.',
    });
  });

  it('POST /api/v1/inventory/suppliers returns 400 and never queries ps_create_supplier when the body is invalid', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/suppliers',
      { name: 'Distribuidora ABC' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened, DTO validation
    // blocked before reaching the controller/service (businessName and
    // taxIdentifier are required).
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/inventory/suppliers returns 200 with the created id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 's-1' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/suppliers',
      { name: 'Distribuidora ABC', businessName: 'ABC S.A.', taxIdentifier: '0801-1234-56789' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('s-1');
  });

  it('PATCH /api/v1/inventory/suppliers/:id returns 400 (not 401) when the supplier does not exist (P0001)', async () => {
    const pgError = new Error('El proveedor no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/suppliers/missing',
      { phone: '9999-9999' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El proveedor no existe.',
    });
  });

  it('PATCH /api/v1/inventory/suppliers/:id returns 200 with the updated id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 's-1' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/suppliers/s-1',
      { phone: '9999-9999' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('s-1');
  });

  it('PATCH /api/v1/inventory/suppliers/:id/status returns 400 when isActive is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/suppliers/s-1/status',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('PATCH /api/v1/inventory/suppliers/:id/status returns 200 with the toggled id on success (route not swallowed by /:id)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 's-1' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/suppliers/s-1/status',
      { isActive: false },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('s-1');
  });

  it('DELETE /api/v1/inventory/suppliers/:id requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/inventory/suppliers/s-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('DELETE /api/v1/inventory/suppliers/:id returns 200 with the confirmation text on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Proveedor eliminado correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/inventory/suppliers/s-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('Proveedor eliminado correctamente.');
  });

  it('DELETE /api/v1/inventory/suppliers/:id returns 400 when the supplier has purchase orders registered (P0001)', async () => {
    const pgError = new Error(
      'No se puede eliminar: el proveedor tiene órdenes de compra registradas.',
    ) as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/inventory/suppliers/s-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
  });
});
