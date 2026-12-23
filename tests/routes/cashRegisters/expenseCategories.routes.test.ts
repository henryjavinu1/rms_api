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

const ID_CATEGORY = '88888888-8888-4888-a888-888888888888';

describe('Expense categories routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/cash-registers/expense-categories requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/cash-registers/expense-categories');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/cash-registers/expense-categories returns 200 with the rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { id_expense_category: ID_CATEGORY, name: 'Servicios públicos', is_active: true },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/cash-registers/expense-categories',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it('POST /api/v1/cash-registers/expense-categories returns 400 when name is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/cash-registers/expense-categories',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/cash-registers/expense-categories returns 400 (not 401) when the name already exists (P0001)', async () => {
    const pgError = new Error(
      'Ya existe una categoría de gasto con el nombre: Servicios públicos',
    ) as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/cash-registers/expense-categories',
      { name: 'Servicios públicos' },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it('POST /api/v1/cash-registers/expense-categories returns 200 on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_CATEGORY }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/cash-registers/expense-categories',
      { name: 'Servicios públicos' },
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it(`PUT /api/v1/cash-registers/expense-categories/${ID_CATEGORY} returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Categoría de gasto actualizada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'PUT',
      `/api/v1/cash-registers/expense-categories/${ID_CATEGORY}`,
      { name: 'Nuevo nombre' },
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it(`DELETE /api/v1/cash-registers/expense-categories/${ID_CATEGORY} returns 400 (not 401) when the category does not exist (P0001)`, async () => {
    const pgError = new Error('La categoría de gasto no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      `/api/v1/cash-registers/expense-categories/${ID_CATEGORY}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it(`DELETE /api/v1/cash-registers/expense-categories/${ID_CATEGORY} returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Categoría de gasto eliminada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      `/api/v1/cash-registers/expense-categories/${ID_CATEGORY}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });
});
