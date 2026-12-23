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

/** Same `requestWithHeaders` convention established in operation routes tests (PR 2/5, 3/5, 4/5). */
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

const ID_ORDER = '55555555-5555-4555-a555-555555555555';
const ID_BRANCH = '99999999-9999-4999-a999-999999999999';
const ID_CUSTOMER = '22222222-2222-4222-a222-222222222222';
const ID_DRIVER = '33333333-3333-4333-a333-333333333333';

describe('Operation delivery routes — JWT-protected + validation', () => {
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

  it(`GET /api/v1/operation/delivery/by-order/${ID_ORDER} requires a Bearer token`, async () => {
    const res = await request(server, 'GET', `/api/v1/operation/delivery/by-order/${ID_ORDER}`);

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it(`GET /api/v1/operation/delivery/by-order/${ID_ORDER} returns 200`, async () => {
    const delivery = { id_delivery: 'd-1', id_order: ID_ORDER };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: delivery }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/operation/delivery/by-order/${ID_ORDER}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, status: 200, data: delivery });
  });

  it(`GET /api/v1/operation/delivery/dispatch-board/${ID_BRANCH} returns 200`, async () => {
    const rows = [{ id_order: ID_ORDER, status: 'EN_CAMINO' }];
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce(rows);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/operation/delivery/dispatch-board/${ID_BRANCH}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, status: 200, data: rows });
  });

  it(`GET /api/v1/operation/delivery?idBranch=${ID_BRANCH} returns 200 with default-coerced limit/page`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]).mockResolvedValueOnce([]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/operation/delivery?idBranch=${ID_BRANCH}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM operation.fn_get_deliveries_filters($1, $2, $3, $4, $5)',
      [ID_BRANCH, null, null, null, null],
    );
  });

  it('GET /api/v1/operation/delivery without idBranch returns 400 (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/operation/delivery',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/operation/delivery returns 200 on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/operation/delivery',
      {
        idBranch: ID_BRANCH,
        idCustomer: ID_CUSTOMER,
        phone: '70000000',
        deliveryAddress: 'Av. Siempre Viva 123',
      },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, status: 200, data: { id_order: ID_ORDER } });
  });

  it('POST /api/v1/operation/delivery returns 400 when idCustomer is missing (DTO validation)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/operation/delivery',
      { idBranch: ID_BRANCH, phone: '70000000' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/operation/delivery returns 400 (not 401) on P0001', async () => {
    const pgError = new Error('El teléfono es obligatorio para domicilio.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      '/api/v1/operation/delivery',
      { idBranch: ID_BRANCH, idCustomer: ID_CUSTOMER, deliveryAddress: 'Av x' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El teléfono es obligatorio para domicilio.',
    });
  });

  it(`POST /api/v1/operation/delivery/${ID_ORDER}/dispatch returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/delivery/${ID_ORDER}/dispatch`,
      { idDriver: ID_DRIVER },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_dispatch_delivery($1, $2, $3) AS result',
      [ID_ORDER, ID_DRIVER, null],
    );
  });

  it(`POST /api/v1/operation/delivery/${ID_ORDER}/dispatch returns 400 when idDriver is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/delivery/${ID_ORDER}/dispatch`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/operation/delivery/${ID_ORDER}/dispatch returns 400 (not 401) on P0001`, async () => {
    const pgError = new Error('El pedido debe estar LISTO para despachar.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/delivery/${ID_ORDER}/dispatch`,
      { idDriver: ID_DRIVER },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El pedido debe estar LISTO para despachar.',
    });
  });

  it(`POST /api/v1/operation/delivery/${ID_ORDER}/confirm returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/delivery/${ID_ORDER}/confirm`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_confirm_delivery($1) AS result',
      [ID_ORDER],
    );
  });

  it(`POST /api/v1/operation/delivery/${ID_ORDER}/confirm returns 400 (not 401) on P0001`, async () => {
    const pgError = new Error('El pedido no está EN_CAMINO.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/delivery/${ID_ORDER}/confirm`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'El pedido no está EN_CAMINO.',
    });
  });

  it(`POST /api/v1/operation/delivery/${ID_ORDER}/settle returns 200 on success`, async () => {
    const row = { o_id_order: ID_ORDER, o_difference: 0 };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([row]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/delivery/${ID_ORDER}/settle`,
      { cashReceived: 100 },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM operation.ps_settle_delivery($1, $2, $3)',
      [ID_ORDER, 100, null],
    );
  });

  it(`POST /api/v1/operation/delivery/${ID_ORDER}/settle returns 400 when cashReceived is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/delivery/${ID_ORDER}/settle`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/operation/delivery/${ID_ORDER}/settle returns 400 (not 401) on P0001 (difference without reason)`, async () => {
    const pgError = new Error(
      'Hay una diferencia en la liquidación (5.00); el motivo es obligatorio.',
    ) as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/delivery/${ID_ORDER}/settle`,
      { cashReceived: 105 },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'Hay una diferencia en la liquidación (5.00); el motivo es obligatorio.',
    });
  });

  it(`POST /api/v1/operation/delivery/${ID_ORDER}/not-delivered returns 200 on success`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: ID_ORDER }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/delivery/${ID_ORDER}/not-delivered`,
      { reason: 'Cliente no contestó', reprogram: true },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT operation.ps_report_delivery_not_delivered($1, $2, $3, $4) AS result',
      [ID_ORDER, 'Cliente no contestó', true, null],
    );
  });

  it(`POST /api/v1/operation/delivery/${ID_ORDER}/not-delivered returns 400 when reason is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/delivery/${ID_ORDER}/not-delivered`,
      { reprogram: true },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/operation/delivery/${ID_ORDER}/not-delivered returns 400 (not 401) on P0001 (cancel without authorization)`, async () => {
    const pgError = new Error(
      'Anular un pedido no entregado requiere autorización de supervisor.',
    ) as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/operation/delivery/${ID_ORDER}/not-delivered`,
      { reason: 'Dirección incorrecta', reprogram: false },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'Anular un pedido no entregado requiere autorización de supervisor.',
    });
  });
});
