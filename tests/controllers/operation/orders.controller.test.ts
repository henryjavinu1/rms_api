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
  addItem,
  create,
  getById,
  list,
  nextNumber,
  recalculateTotals,
  removeItem,
  updateItemQuantity,
} from '@/controllers/operation/orders.controller';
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
  authIdUser?: string;
}): Request {
  return {
    params: opts.params ?? {},
    body: opts.body,
    query: opts.query,
    auth: { idUser: opts.authIdUser ?? 'u-1', nickName: 'henry', idRole: 'r-1', permissions: [] },
  } as unknown as Request;
}

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

const ID_BRANCH = '11111111-1111-4111-a111-111111111111';
const ID_ORDER = '22222222-2222-4222-a222-222222222222';
const ID_ORDER_ITEM = '77777777-7777-4777-a777-777777777777';

describe('orders.controller nextNumber', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the next order number', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 7 }]);

    const req = makeReq({ params: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await nextNumber(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { order_number: 7 },
    });
  });
});

describe('orders.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the full order', async () => {
    const full = { id_order: ID_ORDER, items: [] };
    mockedQuery.mockResolvedValueOnce([{ result: full }]);

    const req = makeReq({ params: { id: ID_ORDER } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: full });
  });

  it('responds 400 when the order does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La orden seleccionada no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('orders.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_orders_filters rows', async () => {
    const rows = [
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
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ query: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ query: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('orders.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created id, using req.auth.idUser as createdBy', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const req = makeReq({
      body: { idBranch: ID_BRANCH, orderType: 'MOSTRADOR' },
      authIdUser: 'cashier-1',
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_create_order($1, $2, $3, $4, $5, $6, $7) AS result',
      [ID_BRANCH, 'MOSTRADOR', 'cashier-1', null, null, null, null],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_order: ID_ORDER },
    });
  });

  it('responds 400 when order_type is invalid (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('order_type inválido. Valores permitidos: MESA, MOSTRADOR, LLEVAR, DOMICILIO.'),
    );

    const req = makeReq({ body: { idBranch: ID_BRANCH, orderType: 'MESA' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('orders.controller recalculateTotals', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the recalculated total', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 55.5 }]);

    const req = makeReq({ params: { id: ID_ORDER } });
    const res = makeRes();
    const next = vi.fn();

    await recalculateTotals(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: { total: 55.5 } });
  });
});

describe('orders.controller addItem', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created order item id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const req = makeReq({
      params: { id: ID_ORDER },
      body: { idProduct: 'p-1', quantity: 2 },
    });
    const res = makeRes();
    const next = vi.fn();

    await addItem(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_order_item: ID_ORDER_ITEM },
    });
  });

  it('responds 400 when the product is not available (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El producto Pizza no está disponible.'));

    const req = makeReq({
      params: { id: ID_ORDER },
      body: { idProduct: 'p-1', quantity: 2 },
    });
    const res = makeRes();
    const next = vi.fn();

    await addItem(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('orders.controller updateItemQuantity', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated order item id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const req = makeReq({ params: { idItem: ID_ORDER_ITEM }, body: { quantity: 3 } });
    const res = makeRes();
    const next = vi.fn();

    await updateItemQuantity(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_order_item: ID_ORDER_ITEM },
    });
  });

  it('responds 400 when the item was already sent to kitchen (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Solo se puede modificar la cantidad mientras el ítem no se envía a cocina.'),
    );

    const req = makeReq({ params: { idItem: ID_ORDER_ITEM }, body: { quantity: 3 } });
    const res = makeRes();
    const next = vi.fn();

    await updateItemQuantity(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('orders.controller removeItem', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the deletion message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Ítem eliminado correctamente.' }]);

    const req = makeReq({ params: { idItem: ID_ORDER_ITEM } });
    const res = makeRes();
    const next = vi.fn();

    await removeItem(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Ítem eliminado correctamente.' },
    });
  });

  it('responds 400 when the item does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El ítem no existe.'));

    const req = makeReq({ params: { idItem: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await removeItem(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
