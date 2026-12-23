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

/** Same `requestWithHeaders` convention already established in branch/units/categories routes tests. */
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

describe('Inventory products routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/inventory/products requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/products');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/products returns 200 with filtered rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_product: 'p-1',
          product_code: 'COD-1',
          name: 'Hamburguesa',
          category_name: 'Platillos',
          product_type: 'PLATILLO',
          price: 50,
          cost: 20,
          is_available: true,
          is_active: true,
          total_count: '1',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/products',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/v1/inventory/products/:id requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/products/p-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/products/:id returns 200 with the full product json when authenticated', async () => {
    const product = { id_product: 'p-1', name: 'Hamburguesa', images: [] };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: product }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/products/p-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(product);
  });

  it('GET /api/v1/inventory/products/:id returns 400 (not 401) when the product does not exist (P0001)', async () => {
    const pgError = new Error('El producto seleccionado no existe.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/products/missing',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El producto seleccionado no existe.',
    });
  });

  it('POST /api/v1/inventory/products returns 400 and never queries ps_create_product when the body is invalid', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/products',
      { idCategory: 'not-a-uuid' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened, DTO validation
    // blocked before reaching the controller/service (required fields missing).
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/inventory/products returns 200 with the created id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'p-2' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/products',
      {
        idCategory: 'c0a80121-7ac0-4d13-8e3f-2b1a2c3d4e5f',
        productCode: 'COD-2',
        name: 'Refresco',
        description: 'Bebida embotellada',
        productType: 'REVENTA',
        price: 15,
        cost: 8,
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('p-2');
  });

  it('PATCH /api/v1/inventory/products/:id returns 400 (not 401) when the product does not exist (P0001)', async () => {
    const pgError = new Error('El producto seleccionado no existe.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/products/missing',
      { name: 'Refresco grande' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El producto seleccionado no existe.',
    });
  });

  it('PATCH /api/v1/inventory/products/:id returns 200 with the updated id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'p-1' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/products/p-1',
      { name: 'Refresco grande' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('p-1');
  });

  it('PATCH /api/v1/inventory/products/:id/status requires a Bearer token (route not swallowed by /:id)', async () => {
    const res = await request(server, 'PATCH', '/api/v1/inventory/products/p-1/status');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('PATCH /api/v1/inventory/products/:id/status returns 200 with the toggled row on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_product: 'p-1', o_is_active: false }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/products/p-1/status',
      { isActive: false },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_product: 'p-1', o_is_active: false });
  });

  it('PATCH /api/v1/inventory/products/:id/availability requires a Bearer token (route not swallowed by /:id)', async () => {
    const res = await request(server, 'PATCH', '/api/v1/inventory/products/p-1/availability');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('PATCH /api/v1/inventory/products/:id/availability returns 200 with the toggled row on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_product: 'p-1', o_is_available: false }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/products/p-1/availability',
      { isAvailable: false },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_product: 'p-1', o_is_available: false });
  });

  it('PATCH /api/v1/inventory/products/:id/availability returns 400 when the product does not exist (P0001)', async () => {
    const pgError = new Error('El producto seleccionado no existe.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/products/missing/availability',
      { isAvailable: false },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it('DELETE /api/v1/inventory/products/:id requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/inventory/products/p-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('DELETE /api/v1/inventory/products/:id returns 200 with the deleted row on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_product: 'p-1' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/inventory/products/p-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_id_product: 'p-1' });
  });

  it('DELETE /api/v1/inventory/products/:id returns 400 when the product does not exist (P0001)', async () => {
    const pgError = new Error('El producto seleccionado no existe.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/inventory/products/missing',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
  });
});
