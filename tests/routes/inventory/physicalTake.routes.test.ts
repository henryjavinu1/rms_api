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

/** Same `requestWithHeaders` convention already established in stock/recipes routes tests. */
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

const ID_PHYSICAL_TAKE = '11111111-1111-4111-a111-111111111111';
const ID_BRANCH = '22222222-2222-4222-a222-222222222222';
const ID_WAREHOUSE = '33333333-3333-4333-a333-333333333333';
const ID_PRODUCT = '44444444-4444-4444-a444-444444444444';

describe('Inventory physical-takes routes — JWT-protected + validation', () => {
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

  it('POST /api/v1/inventory/physical-takes requires a Bearer token', async () => {
    const res = await request(server, 'POST', '/api/v1/inventory/physical-takes');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('POST /api/v1/inventory/physical-takes returns 400 and never queries ps_create_physical_take when the body is invalid', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/physical-takes',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened, DTO validation
    // blocked before reaching the controller/service.
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/inventory/physical-takes returns 200 and sources idUser from the JWT (not the body) on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ id: ID_PHYSICAL_TAKE }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/physical-takes',
      {
        idBranch: ID_BRANCH,
        idWarehouse: ID_WAREHOUSE,
        name: 'Toma enero',
        startDate: '2026-01-01',
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT inventory.ps_create_physical_take($1, $2, $3, $4, $5, $6, $7) AS id',
      [ID_BRANCH, ID_WAREHOUSE, 'Toma enero', '2026-01-01', 'u-1', null, null],
    );
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ idPhysicalTake: ID_PHYSICAL_TAKE });
  });

  it(`GET /api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/products requires a Bearer token`, async () => {
    const res = await request(
      server,
      'GET',
      `/api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/products`,
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it(`GET /api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/products returns 200 with the products rows when authenticated`, async () => {
    const rows = [
      {
        id_product: ID_PRODUCT,
        product_code: 'P001',
        product_name: 'Papa',
        unit_abbr: 'kg',
        system_quantity: 10,
        counted_quantity: null,
        has_count: false,
        difference: null,
      },
    ];
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce(rows);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/products`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(rows);
  });

  it(`POST /api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/count returns 200 and sources idUser from the JWT (not the body) on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_registered_count: 1 }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/count`,
      { details: [{ idProduct: ID_PRODUCT, countedQuantity: 5 }] },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM inventory.ps_register_physical_count($1, $2, $3)',
      [
        ID_PHYSICAL_TAKE,
        'u-1',
        JSON.stringify([
          { id_product: ID_PRODUCT, id_location: null, counted_quantity: 5, observations: null },
        ]),
      ],
    );
  });

  it(`POST /api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/count returns 400 when details is empty (client-side P0001)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/count`,
      { details: [] },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/count requires a Bearer token`, async () => {
    const res = await request(
      server,
      'POST',
      `/api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/count`,
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it(`POST /api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/close returns 400 (not 401) when the physical take does not exist (P0001)`, async () => {
    const pgError = new Error('La toma física no existe o ya está cerrada.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/close`,
      { closingObservations: 'Cierre sin novedades' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'La toma física no existe o ya está cerrada.',
    });
  });

  it(`POST /api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/close returns 200 and sources idUser from the JWT (not the body) on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { o_id_physical_take: ID_PHYSICAL_TAKE, o_status: 'CLOSED', o_adjustments_posted: 1 },
      ]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/close`,
      { closingObservations: 'Cierre sin novedades' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM inventory.ps_close_physical_take($1, $2, $3)',
      [ID_PHYSICAL_TAKE, 'u-1', 'Cierre sin novedades'],
    );
  });

  it(`POST /api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/close requires a Bearer token`, async () => {
    const res = await request(
      server,
      'POST',
      `/api/v1/inventory/physical-takes/${ID_PHYSICAL_TAKE}/close`,
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
