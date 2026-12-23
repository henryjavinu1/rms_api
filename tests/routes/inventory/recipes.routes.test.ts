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

/** Same `requestWithHeaders` convention already established in branch/units/categories/products routes tests. */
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

describe('Inventory recipes routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/inventory/recipes/by-product/:idProduct requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/recipes/by-product/p-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/recipes/by-product/:idProduct returns 200 with the full recipe json when authenticated', async () => {
    const recipe = { id_recipe: 'r-1', id_product: 'p-1', yield_portions: 4, notes: null, items: [] };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: recipe }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/recipes/by-product/p-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(recipe);
  });

  it('GET /api/v1/inventory/recipes/by-product/:idProduct returns 400 (not 401) when the product does not exist (P0001)', async () => {
    const pgError = new Error('El producto no existe o no es de tipo PLATILLO.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/recipes/by-product/missing',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El producto no existe o no es de tipo PLATILLO.',
    });
  });

  it('GET /api/v1/inventory/recipes/:idRecipe/cost requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/recipes/r-1/cost');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/recipes/:idRecipe/cost returns 200 with the scalar numeric cost', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 12.5 }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/recipes/r-1/cost',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe(12.5);
  });

  it('PUT /api/v1/inventory/recipes/by-product/:idProduct requires a Bearer token', async () => {
    const res = await request(server, 'PUT', '/api/v1/inventory/recipes/by-product/p-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('PUT /api/v1/inventory/recipes/by-product/:idProduct returns 400 and never queries ps_upsert_recipe when items has an invalid shape', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'PUT',
      '/api/v1/inventory/recipes/by-product/p-1',
      { items: [{ idIngredient: 'not-a-uuid', idUnit: 'also-not-a-uuid', quantity: 2 }] },
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened — item-shape validation
    // (done inside the service, not the DTO layer, see recipes.dto.ts) blocked
    // before ever building the ps_upsert_recipe query.
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('PUT /api/v1/inventory/recipes/by-product/:idProduct returns 200 with the upserted recipe id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'r-1' }]);

    const res = await requestWithHeaders(
      server,
      'PUT',
      '/api/v1/inventory/recipes/by-product/p-1',
      {
        yieldPortions: 4,
        notes: 'Receta base',
        items: [
          {
            idIngredient: '11111111-1111-1111-1111-111111111111',
            idUnit: '22222222-2222-2222-2222-222222222222',
            quantity: 2,
            wastePct: 5,
          },
        ],
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('r-1');
  });

  it('PUT /api/v1/inventory/recipes/by-product/:idProduct returns 400 when the product is not PLATILLO (P0001)', async () => {
    const pgError = new Error('El producto no existe o no es de tipo PLATILLO.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PUT',
      '/api/v1/inventory/recipes/by-product/missing',
      { yieldPortions: 4 },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it('POST /api/v1/inventory/recipes/recalculate-costs requires a Bearer token', async () => {
    const res = await request(server, 'POST', '/api/v1/inventory/recipes/recalculate-costs');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('POST /api/v1/inventory/recipes/recalculate-costs returns 200 with the updated-count summary row', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_updated_count: 7 }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/recipes/recalculate-costs',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_updated_count: 7 });
  });

  it('GET /api/v1/inventory/recipes/usage/:idIngredient requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/recipes/usage/ing-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/recipes/usage/:idIngredient returns 200 with the usage rows', async () => {
    const rows = [{ id_product: 'p-1', product_name: 'Hamburguesa', quantity: 0.2, unit_abbr: 'kg' }];
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce(rows);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/recipes/usage/ing-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.data).toHaveLength(1);
  });
});
