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

/** Same `requestWithHeaders` convention already established in stock/physical-take routes tests. */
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
const ID_SUPPLIER = '22222222-2222-4222-a222-222222222222';
const ID_WAREHOUSE = '33333333-3333-4333-a333-333333333333';
const ID_ORDER = '44444444-4444-4444-a444-444444444444';

describe('Inventory purchase-orders routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/inventory/purchase-orders requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/purchase-orders');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/purchase-orders returns 200 with the filtered rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_purchase_order: ID_ORDER,
          purchase_order_number: 'OC-001',
          supplier_name: 'Proveedor SA',
          order_date: '2026-01-01',
          total_amount: 118,
          status: 'PENDIENTE',
          total_count: '1',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/inventory/purchase-orders',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it(`GET /api/v1/inventory/purchase-orders/${ID_ORDER} returns 200 with the order detail when authenticated`, async () => {
    const full = {
      id_purchase_order: ID_ORDER,
      purchase_order_number: 'OC-001',
      status: 'PENDIENTE',
      details: [],
    };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: full }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/inventory/purchase-orders/${ID_ORDER}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(full);
  });

  it('POST /api/v1/inventory/purchase-orders returns 400 and never queries ps_create_purchase_order when the body is invalid', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/purchase-orders',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/inventory/purchase-orders returns 200 on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { o_id_purchase_order: ID_ORDER, o_purchase_order_number: 'OC-001' },
      ]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/inventory/purchase-orders',
      {
        idSupplier: ID_SUPPLIER,
        idWarehouse: ID_WAREHOUSE,
        orderDate: '2026-01-01',
        expectedDate: '2026-01-05',
        details: [{ idProduct: ID_PRODUCT, quantityOrdered: 10, unitCost: 5 }],
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM inventory.ps_create_purchase_order($1, $2, $3, $4, $5, $6)',
      [
        ID_SUPPLIER,
        ID_WAREHOUSE,
        '2026-01-01',
        '2026-01-05',
        JSON.stringify([
          { id_product: ID_PRODUCT, quantity_ordered: 10, unit_cost: 5, discount_amount: null, tax_amount: null },
        ]),
        null,
      ],
    );
  });

  it(`PATCH /api/v1/inventory/purchase-orders/${ID_ORDER}/status returns 400 (not 401) when the order does not exist (P0001)`, async () => {
    const pgError = new Error('La orden de compra no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/inventory/purchase-orders/${ID_ORDER}/status`,
      { newStatus: 'CANCELADA' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'La orden de compra no existe.',
    });
  });

  it(`PATCH /api/v1/inventory/purchase-orders/${ID_ORDER}/status returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_purchase_order: ID_ORDER, o_status: 'CANCELADA' }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/inventory/purchase-orders/${ID_ORDER}/status`,
      { newStatus: 'CANCELADA', statusReason: 'Proveedor incumplió' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM inventory.ps_change_purchase_order_status($1, $2, $3)',
      [ID_ORDER, 'CANCELADA', 'Proveedor incumplió'],
    );
  });

  it(`PATCH /api/v1/inventory/purchase-orders/${ID_ORDER}/status requires a Bearer token`, async () => {
    const res = await request(
      server,
      'PATCH',
      `/api/v1/inventory/purchase-orders/${ID_ORDER}/status`,
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it(`GET /api/v1/inventory/purchase-orders/${ID_ORDER}/receipts returns 200 with the nested receipts when authenticated`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_purchase_receipt: 'pr-1',
          receipt_number: 'REC-001',
          receipt_date: '2026-01-10',
          supplier_invoice: null,
          status: 'POSTED',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/inventory/purchase-orders/${ID_ORDER}/receipts`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM inventory.fn_get_purchase_receipts_by_order($1)',
      [ID_ORDER],
    );
  });

  it(`POST /api/v1/inventory/purchase-orders/${ID_ORDER}/receipts returns 200 and sources idUser from the JWT (not the body) on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { o_id_purchase_receipt: 'pr-1', o_receipt_number: 'REC-001' },
      ]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/inventory/purchase-orders/${ID_ORDER}/receipts`,
      {
        receiptDate: '2026-01-10',
        details: [{ idProduct: ID_PRODUCT, quantityReceived: 10, unitCost: 5 }],
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM inventory.ps_create_purchase_receipt($1, $2, $3, $4, $5, $6)',
      [
        ID_ORDER,
        '2026-01-10',
        'u-1',
        JSON.stringify([
          {
            id_product: ID_PRODUCT,
            quantity_received: 10,
            unit_cost: 5,
            price: null,
            wholesale_price: null,
            id_internal_location: null,
            batch_code: null,
            expiration_date: null,
          },
        ]),
        null,
        null,
      ],
    );
  });

  it(`POST /api/v1/inventory/purchase-orders/${ID_ORDER}/receipts returns 400 when details is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/inventory/purchase-orders/${ID_ORDER}/receipts`,
      { receiptDate: '2026-01-10' },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });
});
