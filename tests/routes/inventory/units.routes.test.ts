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

/** Same `requestWithHeaders` convention already established in branch/security/config routes tests. */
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

describe('Inventory units routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/inventory/units requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/units');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/units returns 200 with filtered rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_unit: 'u-1',
          name: 'Kilogramo',
          abbreviation: 'kg',
          type: 'PESO',
          is_active: true,
          total_count: '1',
        },
      ]);

    const res = await requestWithHeaders(server, 'GET', '/api/v1/inventory/units', undefined, authHeader());

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/v1/inventory/units/:id returns 200 with the unit row when authenticated', async () => {
    const row = {
      id_unit: 'u-1',
      name: 'Kilogramo',
      abbreviation: 'kg',
      description: null,
      type: 'PESO',
      is_active: true,
    };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([row]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/units/u-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(row);
  });

  it('POST /api/v1/inventory/units returns 400 and never queries ps_create_unit when the body is invalid', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/units',
      { name: 'Kilogramo' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened, DTO validation
    // blocked before reaching the controller/service (abbreviation is required).
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/inventory/units returns 200 with the created id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'u-2' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/units',
      { name: 'Kilogramo', abbreviation: 'kg' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('u-2');
  });

  it('PATCH /api/v1/inventory/units/:id returns 400 (not 401) when the unit does not exist (P0001)', async () => {
    const pgError = new Error('La unidad seleccionada no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/units/missing',
      { name: 'Kilo' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'La unidad seleccionada no existe.',
    });
  });

  it('PATCH /api/v1/inventory/units/:id returns 200 with the confirmation text on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Unidad actualizada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/inventory/units/u-1',
      { name: 'Kilo' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('Unidad actualizada correctamente.');
  });

  it('DELETE /api/v1/inventory/units/:id requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/inventory/units/u-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('DELETE /api/v1/inventory/units/:id returns 200 with the confirmation text on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Unidad eliminada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/inventory/units/u-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('Unidad eliminada correctamente.');
  });

  it('GET /api/v1/inventory/units/conversions requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/units/conversions');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/units/conversions returns 200 with rows when authenticated (route not swallowed by /:id)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_unit_conversion: 'c-1',
          from_unit: 'u-1',
          from_abbr: 'kg',
          to_unit: 'u-2',
          to_abbr: 'g',
          factor: '1000',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/units/conversions',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.data).toHaveLength(1);
  });

  it('POST /api/v1/inventory/units/conversions returns 400 and never queries ps_create_unit_conversion when the body is invalid', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/units/conversions',
      { fromUnit: 'not-a-uuid', toUnit: 'u-2', factor: 1000 },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/inventory/units/conversions returns 200 with the created id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'c-2' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/units/conversions',
      {
        fromUnit: 'c3f1a7e4-9b2d-4e5f-8a3c-1234567890ab',
        toUnit: 'd4f2b8f5-ac3e-5f6a-9b4d-234567890abc',
        factor: 1000,
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('c-2');
  });

  it('DELETE /api/v1/inventory/units/conversions/:id requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/inventory/units/conversions/c-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('DELETE /api/v1/inventory/units/conversions/:id returns 200 with the confirmation text on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Conversión eliminada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/inventory/units/conversions/c-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('Conversión eliminada correctamente.');
  });
});
