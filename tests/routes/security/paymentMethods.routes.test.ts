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

/** Same `requestWithHeaders` convention already established in roles.routes.test.ts. */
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

describe('Security payment-methods routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/security/payment-methods requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/security/payment-methods');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/security/payment-methods returns 200 with rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { id_payment_method: 'p-1', name: 'Efectivo', description: null, is_active: true },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/payment-methods',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/v1/security/payment-methods/:id returns 200 with the payment method row when authenticated', async () => {
    const row = { id_payment_method: 'p-1', name: 'Efectivo', description: null, is_active: true };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([row]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/payment-methods/p-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(row);
  });

  it('POST /api/v1/security/payment-methods returns 400 and never queries ps_create_payment_method when name is missing', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/payment-methods',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/security/payment-methods returns 200 with the created id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'p-2' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/security/payment-methods',
      { name: 'Tarjeta' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('p-2');
  });

  it('PATCH /api/v1/security/payment-methods/:id returns 400 (not 401) when the payment method does not exist (P0001)', async () => {
    const pgError = new Error('El método de pago no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/payment-methods/missing',
      { name: 'Tarjeta' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El método de pago no existe.',
    });
  });

  it('PATCH /api/v1/security/payment-methods/:id returns 200 with the updated id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'p-1' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      '/api/v1/security/payment-methods/p-1',
      { name: 'Tarjeta' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('p-1');
  });

  it('DELETE /api/v1/security/payment-methods/:id requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/security/payment-methods/p-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('DELETE /api/v1/security/payment-methods/:id returns 200 with the confirmation text on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Método de pago eliminado correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      '/api/v1/security/payment-methods/p-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toBe('Método de pago eliminado correctamente.');
  });
});
