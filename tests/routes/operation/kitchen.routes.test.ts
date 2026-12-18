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

/** Same `requestWithHeaders` convention established in operation/orders routes tests (PR 2/5, PR 3/5). */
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

const ID_STATION = '11111111-1111-4111-a111-111111111111';
const ID_ORDER_ITEM = '77777777-7777-4777-a777-777777777777';
const ID_BRANCH = '99999999-9999-4999-a999-999999999999';

describe('Operation kitchen routes — JWT-protected + validation', () => {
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

  it(`GET /api/v1/operation/kitchen/tickets/${ID_STATION} requires a Bearer token`, async () => {
    const res = await request(server, 'GET', `/api/v1/operation/kitchen/tickets/${ID_STATION}`);

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it(`GET /api/v1/operation/kitchen/tickets/${ID_STATION} returns 200 with default warning/late minutes`, async () => {
    const rows = [{ id_order_item: ID_ORDER_ITEM, kitchen_status: 'ENVIADO' }];
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce(rows);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/operation/kitchen/tickets/${ID_STATION}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM operation.fn_get_kitchen_tickets_by_station($1, $2, $3)',
      [ID_STATION, null, null],
    );
  });

  it(`GET /api/v1/operation/kitchen/tickets/${ID_STATION}?warningMinutes=15&lateMinutes=30 returns 200 and coerces query params`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]).mockResolvedValueOnce([]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/operation/kitchen/tickets/${ID_STATION}?warningMinutes=15&lateMinutes=30`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM operation.fn_get_kitchen_tickets_by_station($1, $2, $3)',
      [ID_STATION, 15, 30],
    );
  });

  it(`GET /api/v1/operation/kitchen/tickets/${ID_STATION}?warningMinutes=abc returns 400 (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/operation/kitchen/tickets/${ID_STATION}?warningMinutes=abc`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`GET /api/v1/operation/kitchen/monitor/${ID_BRANCH} returns 200 with the counters`, async () => {
    const row = { pending_count: '2', preparing_count: '1', ready_count: '0', late_count: '0' };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([row]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/operation/kitchen/monitor/${ID_BRANCH}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, status: 200, data: row });
  });

  it(`PATCH /api/v1/operation/kitchen/items/${ID_ORDER_ITEM}/status returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/operation/kitchen/items/${ID_ORDER_ITEM}/status`,
      { newStatus: 'PREPARANDO' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_update_item_kitchen_status($1, $2) AS result',
      [ID_ORDER_ITEM, 'PREPARANDO'],
    );
  });

  it(`PATCH /api/v1/operation/kitchen/items/${ID_ORDER_ITEM}/status returns 400 when newStatus is not PREPARANDO/LISTO (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/operation/kitchen/items/${ID_ORDER_ITEM}/status`,
      { newStatus: 'ENVIADO' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`PATCH /api/v1/operation/kitchen/items/${ID_ORDER_ITEM}/status returns 400 (not 401) on P0001`, async () => {
    const pgError = new Error('Solo un ítem ENVIADO puede pasar a PREPARANDO.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'PATCH',
      `/api/v1/operation/kitchen/items/${ID_ORDER_ITEM}/status`,
      { newStatus: 'PREPARANDO' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'Solo un ítem ENVIADO puede pasar a PREPARANDO.',
    });
  });

  it(`POST /api/v1/operation/kitchen/items/${ID_ORDER_ITEM}/recover returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/kitchen/items/${ID_ORDER_ITEM}/recover`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_recover_kitchen_item($1) AS result',
      [ID_ORDER_ITEM],
    );
  });

  it(`POST /api/v1/operation/kitchen/items/${ID_ORDER_ITEM}/recover returns 400 (not 401) on P0001`, async () => {
    const pgError = new Error('Solo se puede recuperar un ítem en estado LISTO.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/kitchen/items/${ID_ORDER_ITEM}/recover`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'Solo se puede recuperar un ítem en estado LISTO.',
    });
  });
});
