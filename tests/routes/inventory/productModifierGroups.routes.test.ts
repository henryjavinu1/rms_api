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

/** Same `requestWithHeaders` convention already established in productImages routes tests. */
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

describe('Inventory products/:idProduct/modifier-groups routes (nested) — JWT-protected + validation', () => {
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

  it('GET /api/v1/inventory/products/:idProduct/modifier-groups requires a Bearer token', async () => {
    const res = await request(
      server,
      'GET',
      '/api/v1/inventory/products/p-1/modifier-groups',
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/products/:idProduct/modifier-groups returns 200 with the product’s groups when authenticated (idProduct merged from parent route)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { id_modifier_group: 'mg-1', name: 'Tamaño', selection_type: 'UNICA', is_required: true },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/products/p-1/modifier-groups',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.data).toHaveLength(1);
  });

  it('PUT /api/v1/inventory/products/:idProduct/modifier-groups returns 400 and never queries ps_set_product_modifier_groups when the body is invalid', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'PUT',
      '/api/v1/inventory/products/p-1/modifier-groups',
      { idModifierGroups: ['not-a-uuid'] },
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened, DTO validation
    // (each() IsUUID) blocked before reaching the controller/service.
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('PUT /api/v1/inventory/products/:idProduct/modifier-groups returns 200 with the assigned count on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 2 }]);

    const res = await requestWithHeaders(
      server,
      'PUT',
      '/api/v1/inventory/products/p-1/modifier-groups',
      { idModifierGroups: ['11111111-1111-4111-a111-111111111111', '22222222-2222-4222-a222-222222222222'] },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe(2);
  });

  it('PUT /api/v1/inventory/products/:idProduct/modifier-groups returns 400 (not 401) when the product does not exist (P0001)', async () => {
    const pgError = new Error('El producto seleccionado no existe.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PUT',
      '/api/v1/inventory/products/missing/modifier-groups',
      { idModifierGroups: [] },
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
});
