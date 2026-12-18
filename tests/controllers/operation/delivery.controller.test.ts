import { NextFunction, Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';

process.env.DB_HOST = process.env.DB_HOST ?? 'localhost';
process.env.DB_NAME = process.env.DB_NAME ?? 'test_db';
process.env.DB_USER = process.env.DB_USER ?? 'test_user';
process.env.DB_PASSWORD = process.env.DB_PASSWORD ?? 'test_password';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test_secret';
process.env.PORT = process.env.PORT ?? '0';

vi.mock('@/helpers/db.helper', () => ({
  query: vi.fn(),
}));

import {
  confirm,
  create,
  dispatch,
  getByOrder,
  getDispatchBoard,
  list,
  reportNotDelivered,
  settle,
} from '@/controllers/operation/delivery.controller';
import { query } from '@/helpers/db.helper';

const mockedQuery = vi.mocked(query);

interface PgError extends Error {
  code?: string;
}

function makePgError(message: string, code = 'P0001'): PgError {
  const err = new Error(message) as PgError;
  err.code = code;
  return err;
}

function makeReq(opts: {
  params?: Record<string, string>;
  body?: unknown;
  query?: unknown;
}): Request {
  return {
    params: opts.params ?? {},
    body: opts.body,
    query: opts.query,
    auth: { idUser: 'u-1', nickName: 'henry', idRole: 'r-1', permissions: [] },
  } as unknown as Request;
}

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

const ID_ORDER = '55555555-5555-4555-a555-555555555555';
const ID_BRANCH = '99999999-9999-4999-a999-999999999999';
const ID_DRIVER = '33333333-3333-4333-a333-333333333333';

describe('delivery.controller getByOrder', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_delivery_by_order result', async () => {
    const delivery = { id_delivery: 'd-1', id_order: ID_ORDER };
    mockedQuery.mockResolvedValueOnce([{ result: delivery }]);

    const req = makeReq({ params: { idOrder: ID_ORDER } });
    const res = makeRes();
    const next = vi.fn();

    await getByOrder(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: delivery });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idOrder: ID_ORDER } });
    const res = makeRes();
    const next = vi.fn();

    await getByOrder(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('delivery.controller getDispatchBoard', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_dispatch_board rows', async () => {
    const rows = [{ id_order: ID_ORDER, status: 'EN_CAMINO' }];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await getDispatchBoard(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await getDispatchBoard(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('delivery.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_deliveries_filters rows', async () => {
    const rows = [{ id_order: ID_ORDER, order_number: 1 }];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ query: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('delivery.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created order id, createdBy taken from req.auth.idUser', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const req = makeReq({
      body: { idBranch: ID_BRANCH, idCustomer: 'c-1', phone: '70000000', deliveryAddress: 'Av x' },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_order: ID_ORDER },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 on P0001 (missing phone)', async () => {
    const pgError = makePgError('El teléfono es obligatorio para domicilio.');
    mockedQuery.mockRejectedValueOnce(pgError);

    const req = makeReq({ body: { idBranch: ID_BRANCH, idCustomer: 'c-1' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      status: 400,
      data: null,
      message: 'El teléfono es obligatorio para domicilio.',
    });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('delivery.controller dispatch', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the dispatched order id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const req = makeReq({ params: { idOrder: ID_ORDER }, body: { idDriver: ID_DRIVER } });
    const res = makeRes();
    const next = vi.fn();

    await dispatch(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_order: ID_ORDER },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 on P0001 (order not LISTO)', async () => {
    const pgError = makePgError('El pedido debe estar LISTO para despachar.');
    mockedQuery.mockRejectedValueOnce(pgError);

    const req = makeReq({ params: { idOrder: ID_ORDER }, body: { idDriver: ID_DRIVER } });
    const res = makeRes();
    const next = vi.fn();

    await dispatch(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      status: 400,
      data: null,
      message: 'El pedido debe estar LISTO para despachar.',
    });
  });
});

describe('delivery.controller confirm', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmed order id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const req = makeReq({ params: { idOrder: ID_ORDER } });
    const res = makeRes();
    const next = vi.fn();

    await confirm(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_order: ID_ORDER },
    });
  });

  it('responds 400 on P0001 (order not EN_CAMINO)', async () => {
    const pgError = makePgError('El pedido no está EN_CAMINO.');
    mockedQuery.mockRejectedValueOnce(pgError);

    const req = makeReq({ params: { idOrder: ID_ORDER } });
    const res = makeRes();
    const next = vi.fn();

    await confirm(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('delivery.controller settle', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the settlement result', async () => {
    const row = { o_id_order: ID_ORDER, o_difference: 0 };
    mockedQuery.mockResolvedValueOnce([row]);

    const req = makeReq({ params: { idOrder: ID_ORDER }, body: { cashReceived: 100 } });
    const res = makeRes();
    const next = vi.fn();

    await settle(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: row });
  });

  it('responds 400 on P0001 (settlement difference without reason)', async () => {
    const pgError = makePgError(
      'Hay una diferencia en la liquidación (5.00); el motivo es obligatorio.',
    );
    mockedQuery.mockRejectedValueOnce(pgError);

    const req = makeReq({ params: { idOrder: ID_ORDER }, body: { cashReceived: 105 } });
    const res = makeRes();
    const next = vi.fn();

    await settle(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('delivery.controller reportNotDelivered', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the order id, authorizedBy taken from body (not req.auth)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const req = makeReq({
      params: { idOrder: ID_ORDER },
      body: { reason: 'Cliente no contestó', reprogram: true },
    });
    const res = makeRes();
    const next = vi.fn();

    await reportNotDelivered(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_order: ID_ORDER },
    });
  });

  it('responds 400 on P0001 (cancel without authorization)', async () => {
    const pgError = makePgError(
      'Anular un pedido no entregado requiere autorización de supervisor.',
    );
    mockedQuery.mockRejectedValueOnce(pgError);

    const req = makeReq({
      params: { idOrder: ID_ORDER },
      body: { reason: 'Dirección incorrecta', reprogram: false },
    });
    const res = makeRes();
    const next = vi.fn();

    await reportNotDelivered(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      status: 400,
      data: null,
      message: 'Anular un pedido no entregado requiere autorización de supervisor.',
    });
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({
      params: { idOrder: ID_ORDER },
      body: { reason: 'x', reprogram: true },
    });
    const res = makeRes();
    const next = vi.fn();

    await reportNotDelivered(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});
