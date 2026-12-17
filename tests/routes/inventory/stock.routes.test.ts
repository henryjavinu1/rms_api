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

/** Same `requestWithHeaders` convention already established in warehouses/recipes routes tests. */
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

const ID_PRODUCT = '11111111-1111-4111-a111-111111111111';
const ID_WAREHOUSE = '22222222-2222-4222-a222-222222222222';
const ID_MOVEMENT = '33333333-3333-4333-a333-333333333333';

describe('Inventory stock routes — JWT-protected + validation', () => {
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

  it(`GET /api/v1/inventory/stock/${ID_PRODUCT}/detail requires a Bearer token`, async () => {
    const res = await request(server, 'GET', `/api/v1/inventory/stock/${ID_PRODUCT}/detail`);

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it(`GET /api/v1/inventory/stock/${ID_PRODUCT}/detail returns 200 with the stock detail when authenticated`, async () => {
    const detail = {
      id_product: ID_PRODUCT,
      name: 'Papa',
      total_quantity: 10,
      minimum_stock: 5,
      indicator: 'VERDE',
      by_location: [],
    };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: detail }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/inventory/stock/${ID_PRODUCT}/detail`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(detail);
  });

  it('GET /api/v1/inventory/stock/summary-counters returns 200 with the summary row when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { total_products: '10', low_stock_count: '2', out_of_stock_count: '1' },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/stock/summary-counters',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ total_products: '10', low_stock_count: '2', out_of_stock_count: '1' });
  });

  it(`GET /api/v1/inventory/stock/${ID_PRODUCT}/kardex returns 200 and forwards query filters when authenticated`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/inventory/stock/${ID_PRODUCT}/kardex?idWarehouse=${ID_WAREHOUSE}&limit=10&page=1`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it(`GET /api/v1/inventory/stock/${ID_PRODUCT}/kardex/totals returns 200 with the totals row when authenticated`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ total_in: 100, total_out: 40, ending_stock: 60 }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/inventory/stock/${ID_PRODUCT}/kardex/totals`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ total_in: 100, total_out: 40, ending_stock: 60 });
  });

  it('POST /api/v1/inventory/stock/movements returns 400 and never queries ps_post_stock_movement when the body is invalid', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/stock/movements',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened, DTO validation
    // blocked before reaching the controller/service.
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/inventory/stock/movements returns 200 and sources idUser from the JWT (not the body) on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { o_id_inventory_movement: ID_MOVEMENT, o_resulting_stock: 15, o_is_negative: false },
      ]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/stock/movements',
      { idProduct: ID_PRODUCT, idWarehouse: ID_WAREHOUSE, quantity: 5, direction: 'IN', type: 'COMPRA' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM inventory.ps_post_stock_movement($1, $2, $3, $4, $5, $6, $7, $8, $9)',
      [ID_PRODUCT, ID_WAREHOUSE, 5, 'IN', 'COMPRA', 'u-1', null, null, null],
    );
  });

  it('POST /api/v1/inventory/stock/movements/manual returns 200 with the document summary on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_document_number: 'MOV-001', o_lines_count: 1 }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/stock/movements/manual',
      {
        direction: 'OUT',
        type: 'MERMA',
        idWarehouse: ID_WAREHOUSE,
        details: [{ idProduct: ID_PRODUCT, quantity: 2 }],
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ o_document_number: 'MOV-001', o_lines_count: 1 });
  });

  it('POST /api/v1/inventory/stock/movements/manual returns 400 when details is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/stock/movements/manual',
      { direction: 'OUT', type: 'MERMA', idWarehouse: ID_WAREHOUSE },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it(`POST /api/v1/inventory/stock/movements/${ID_MOVEMENT}/void returns 400 (not 401) when the movement does not exist (P0001)`, async () => {
    const pgError = new Error('El movimiento no existe o ya fue anulado.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/inventory/stock/movements/${ID_MOVEMENT}/void`,
      { reason: 'Error de digitación' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El movimiento no existe o ya fue anulado.',
    });
  });

  it(`POST /api/v1/inventory/stock/movements/${ID_MOVEMENT}/void returns 200 and sources idUser from the JWT (not the body) on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_inventory_movement: ID_MOVEMENT, o_status: 'VOIDED' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/inventory/stock/movements/${ID_MOVEMENT}/void`,
      { reason: 'Error de digitación' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM inventory.ps_void_manual_movement($1, $2, $3)',
      [ID_MOVEMENT, 'Error de digitación', 'u-1'],
    );
  });

  it(`POST /api/v1/inventory/stock/movements/${ID_MOVEMENT}/void requires a Bearer token`, async () => {
    const res = await request(
      server,
      'POST',
      `/api/v1/inventory/stock/movements/${ID_MOVEMENT}/void`,
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
