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

/** Same `requestWithHeaders` convention already established in categories/recipes routes tests. */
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

describe('Inventory modifier-groups routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/inventory/modifier-groups requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/modifier-groups');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/modifier-groups returns 200 with filtered rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_modifier_group: 'mg-1',
          name: 'Tamaño',
          selection_type: 'UNICA',
          is_required: true,
          max_selections: null,
          total_count: '1',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/modifier-groups',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.data).toHaveLength(1);
  });

  it('POST /api/v1/inventory/modifier-groups returns 400 and never queries ps_create_modifier_group when the body is invalid', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/modifier-groups',
      { name: 'Tamaño', selectionType: 'OTRO' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened, DTO validation
    // blocked before reaching the controller/service.
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/inventory/modifier-groups returns 200 with the created id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'mg-1' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/modifier-groups',
      { name: 'Tamaño', selectionType: 'UNICA' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('mg-1');
  });

  it('PATCH /api/v1/inventory/modifier-groups/:id returns 400 (not 401) when the group does not exist (P0001)', async () => {
    const pgError = new Error('El grupo de modificadores no existe.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/modifier-groups/missing',
      { name: 'Tamaño grande' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El grupo de modificadores no existe.',
    });
  });

  it('PATCH /api/v1/inventory/modifier-groups/:id returns 200 with the updated id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'mg-1' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/modifier-groups/mg-1',
      { name: 'Tamaño grande' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('mg-1');
  });

  it('DELETE /api/v1/inventory/modifier-groups/:id requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/inventory/modifier-groups/mg-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('DELETE /api/v1/inventory/modifier-groups/:id returns 200 with the confirmation text on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { result: 'Grupo de modificadores eliminado correctamente.' },
      ]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/inventory/modifier-groups/mg-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('Grupo de modificadores eliminado correctamente.');
  });

  it('GET /api/v1/inventory/modifier-groups/:idGroup/modifiers requires a Bearer token', async () => {
    const res = await request(
      server,
      'GET',
      '/api/v1/inventory/modifier-groups/mg-1/modifiers',
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/modifier-groups/:idGroup/modifiers returns 200 with the group’s modifiers when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_modifier: 'm-1',
          name: 'Grande',
          extra_price: 2.5,
          id_ingredient: null,
          ingredient_name: null,
          quantity: null,
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/modifier-groups/mg-1/modifiers',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.data).toHaveLength(1);
  });

  it('POST /api/v1/inventory/modifier-groups/:idGroup/modifiers returns 400 and never queries ps_create_modifier when the body is invalid', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/modifier-groups/mg-1/modifiers',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/inventory/modifier-groups/:idGroup/modifiers returns 200 with the created modifier id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'm-1' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/modifier-groups/mg-1/modifiers',
      { name: 'Grande' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('m-1');
  });
});
