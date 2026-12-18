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

function authHeader(idUser = 'u-1'): Record<string, string> {
  const token = jwt.sign({ idUser, nickName: 'henry', idRole: 'r-1' }, process.env.JWT_SECRET as string, {
    expiresIn: '1h',
  });
  return { Authorization: `Bearer ${token}` };
}

/** Same `requestWithHeaders` convention established in operation/tables routes tests (PR 1/5). */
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

const ID_BRANCH = '11111111-1111-4111-a111-111111111111';
const ID_ORDER = '22222222-2222-4222-a222-222222222222';
const ID_ORDER_ITEM = '77777777-7777-4777-a777-777777777777';
const ID_SUPERVISOR = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
const ID_TABLE_DEST = 'bbbbbbbb-bbbb-4bbb-abbb-bbbbbbbbbbbb';
const ID_ORDER_DEST = 'dddddddd-dddd-4ddd-addd-dddddddddddd';

describe('Operation orders routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/operation/orders requires a Bearer token', async () => {
    const res = await request(server, 'GET', `/api/v1/operation/orders?idBranch=${ID_BRANCH}`);

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it(`GET /api/v1/operation/orders/next-number/${ID_BRANCH} returns 200 (literal segment wins over /:id)`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 7 }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/operation/orders/next-number/${ID_BRANCH}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.fn_next_order_number($1) AS result',
      [ID_BRANCH],
    );
  });

  it(`GET /api/v1/operation/orders/${ID_ORDER} returns 200 with the full order`, async () => {
    const full = { id_order: ID_ORDER, items: [] };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: full }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/operation/orders/${ID_ORDER}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.fn_get_order_by_id_full($1) AS result',
      [ID_ORDER],
    );
  });

  it('GET /api/v1/operation/orders returns 200 with the filtered rows', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
          id_order: ID_ORDER,
          order_number: 1,
          order_type: 'MESA',
          status: 'ABIERTA',
          table_number: 5,
          total: 100,
          opened_at: '2026-12-17T10:00:00',
          total_count: '1',
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/operation/orders?idBranch=${ID_BRANCH}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it('GET /api/v1/operation/orders returns 400 when idBranch is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/operation/orders',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/operation/orders returns 200 on success, forwarding req.auth.idUser as created_by', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/operation/orders',
      { idBranch: ID_BRANCH, orderType: 'MOSTRADOR' },
      authHeader('cashier-1'),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_create_order($1, $2, $3, $4, $5, $6, $7) AS result',
      [ID_BRANCH, 'MOSTRADOR', 'cashier-1', null, null, null, null],
    );
  });

  it('POST /api/v1/operation/orders returns 400 when orderType is invalid (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/operation/orders',
      { idBranch: ID_BRANCH, orderType: 'INVALIDO' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/operation/orders/${ID_ORDER}/recalculate-totals returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 55.5 }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/${ID_ORDER}/recalculate-totals`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_recalculate_order_totals($1) AS result',
      [ID_ORDER],
    );
  });

  it(`POST /api/v1/operation/orders/${ID_ORDER}/items returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/${ID_ORDER}/items`,
      { idProduct: '99999999-9999-4999-a999-999999999999', quantity: 2 },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_add_order_item($1, $2, $3, $4, $5, $6) AS result',
      [ID_ORDER, '99999999-9999-4999-a999-999999999999', 2, null, null, null],
    );
  });

  it(`POST /api/v1/operation/orders/${ID_ORDER}/items returns 400 when quantity is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/${ID_ORDER}/items`,
      { idProduct: '99999999-9999-4999-a999-999999999999' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`PATCH /api/v1/operation/orders/items/${ID_ORDER_ITEM} returns 200 on success (literal /items/ segment, not nested under order id)`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/operation/orders/items/${ID_ORDER_ITEM}`,
      { quantity: 3 },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_update_order_item_quantity($1, $2) AS result',
      [ID_ORDER_ITEM, 3],
    );
  });

  it(`PATCH /api/v1/operation/orders/items/${ID_ORDER_ITEM} returns 400 (not 401) when the item cannot be modified (P0001)`, async () => {
    const pgError = new Error(
      'Solo se puede modificar la cantidad mientras el ítem no se envía a cocina.',
    ) as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/operation/orders/items/${ID_ORDER_ITEM}`,
      { quantity: 3 },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'Solo se puede modificar la cantidad mientras el ítem no se envía a cocina.',
    });
  });

  it(`DELETE /api/v1/operation/orders/items/${ID_ORDER_ITEM} returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Ítem eliminado correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'DELETE',
      `/api/v1/operation/orders/items/${ID_ORDER_ITEM}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_remove_order_item($1) AS result',
      [ID_ORDER_ITEM],
    );
  });

  it(`DELETE /api/v1/operation/orders/items/${ID_ORDER_ITEM} requires a Bearer token`, async () => {
    const res = await request(server, 'DELETE', `/api/v1/operation/orders/items/${ID_ORDER_ITEM}`);

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it(`POST /api/v1/operation/orders/items/${ID_ORDER_ITEM}/cancel-authorized returns 200, forwarding req.auth.idUser as cancelled_by`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/items/${ID_ORDER_ITEM}/cancel-authorized`,
      { cancelReason: 'Cliente cambió de opinión', authorizedBy: ID_SUPERVISOR },
      authHeader('waiter-1'),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_cancel_order_item_authorized($1, $2, $3, $4, $5) AS result',
      [ID_ORDER_ITEM, 'Cliente cambió de opinión', 'waiter-1', ID_SUPERVISOR, null],
    );
  });

  it(`POST /api/v1/operation/orders/items/${ID_ORDER_ITEM}/cancel-authorized returns 400 when authorizedBy is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/items/${ID_ORDER_ITEM}/cancel-authorized`,
      { cancelReason: 'motivo' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/operation/orders/${ID_ORDER}/send-to-kitchen returns 200 with the kitchen tickets/items counters`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_kitchen_tickets_created: 1, o_items_sent: 3 }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/${ID_ORDER}/send-to-kitchen`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM operation.ps_send_order_to_kitchen($1, $2)',
      [ID_ORDER, null],
    );
  });

  it(`POST /api/v1/operation/orders/${ID_ORDER}/send-to-kitchen returns 400 (not 401) when there are no pending items (P0001)`, async () => {
    const pgError = new Error('No hay ítems pendientes de envío.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/${ID_ORDER}/send-to-kitchen`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it(`POST /api/v1/operation/orders/items/${ID_ORDER_ITEM}/mark-delivered returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/items/${ID_ORDER_ITEM}/mark-delivered`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_mark_item_delivered($1) AS result',
      [ID_ORDER_ITEM],
    );
  });

  it(`POST /api/v1/operation/orders/${ID_ORDER}/request-account returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/${ID_ORDER}/request-account`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_request_account($1) AS result',
      [ID_ORDER],
    );
  });

  it(`POST /api/v1/operation/orders/${ID_ORDER}/resume returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/${ID_ORDER}/resume`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_resume_order($1) AS result',
      [ID_ORDER],
    );
  });

  it(`POST /api/v1/operation/orders/${ID_ORDER}/cancel returns 200, forwarding req.auth.idUser as cancelled_by`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/${ID_ORDER}/cancel`,
      { reason: 'Cliente se retiró', authorizedBy: ID_SUPERVISOR },
      authHeader('cashier-1'),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_cancel_order($1, $2, $3, $4) AS result',
      [ID_ORDER, 'Cliente se retiró', 'cashier-1', ID_SUPERVISOR],
    );
  });

  it(`POST /api/v1/operation/orders/${ID_ORDER}/cancel returns 400 when reason is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/${ID_ORDER}/cancel`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/operation/orders/${ID_ORDER}/move-table returns 200, forwarding req.auth.idUser as moved_by`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/${ID_ORDER}/move-table`,
      { toTable: ID_TABLE_DEST },
      authHeader('waiter-1'),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_move_table($1, $2, $3, $4, $5) AS result',
      [ID_ORDER, ID_TABLE_DEST, 'waiter-1', null, null],
    );
  });

  it(`POST /api/v1/operation/orders/${ID_ORDER}/move-table returns 400 when toTable is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/orders/${ID_ORDER}/move-table`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/operation/orders/merge-tables returns 200, forwarding req.auth.idUser as moved_by (literal segment wins over /:id)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER_DEST }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/operation/orders/merge-tables',
      { idOrderOrigin: ID_ORDER, idOrderDestination: ID_ORDER_DEST },
      authHeader('waiter-1'),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_merge_tables($1, $2, $3, $4, $5) AS result',
      [ID_ORDER, ID_ORDER_DEST, 'waiter-1', null, null],
    );
  });

  it('POST /api/v1/operation/orders/merge-tables returns 400 when idOrderDestination is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/operation/orders/merge-tables',
      { idOrderOrigin: ID_ORDER },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/operation/orders/transfer-items returns 200, forwarding req.auth.idUser as moved_by (literal segment wins over /:id)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 1 }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/operation/orders/transfer-items',
      { itemIds: [ID_ORDER_ITEM], idOrderDestination: ID_ORDER_DEST },
      authHeader('waiter-1'),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_transfer_order_items($1, $2, $3, $4) AS result',
      [[ID_ORDER_ITEM], ID_ORDER_DEST, 'waiter-1', null],
    );
  });

  it('POST /api/v1/operation/orders/transfer-items returns 400 when itemIds is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/operation/orders/transfer-items',
      { idOrderDestination: ID_ORDER_DEST },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/operation/orders/transfer-items requires a Bearer token', async () => {
    const res = await request(server, 'POST', '/api/v1/operation/orders/transfer-items');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
