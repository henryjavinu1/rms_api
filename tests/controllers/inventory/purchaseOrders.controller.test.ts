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
  changeStatus,
  create,
  getById,
  getFilters,
} from '@/controllers/inventory/purchaseOrders.controller';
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
  auth?: { idUser: string };
}): Request {
  return {
    params: opts.params ?? {},
    body: opts.body,
    query: opts.query,
    auth: opts.auth ?? { idUser: 'u-1', nickName: 'henry', idRole: 'r-1', permissions: [] },
  } as unknown as Request;
}

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

const ID_PRODUCT = '11111111-1111-4111-a111-111111111111';

describe('purchaseOrders.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_purchase_order_by_id_full result', async () => {
    const full = {
      id_purchase_order: 'po-1',
      purchase_order_number: 'OC-001',
      status: 'PENDIENTE',
      details: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: full }]);

    const req = makeReq({ params: { id: 'po-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: full });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the order does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La orden de compra no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('purchaseOrders.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_purchase_orders_filters rows', async () => {
    const rows = [
      {
        id_purchase_order: 'po-1',
        purchase_order_number: 'OC-001',
        supplier_name: 'Proveedor SA',
        order_date: '2026-01-01',
        total_amount: 118,
        status: 'PENDIENTE',
        total_count: '1',
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getFilters(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getFilters(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('purchaseOrders.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the ps_create_purchase_order summary row', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_purchase_order: 'po-1', o_purchase_order_number: 'OC-001' },
    ]);

    const req = makeReq({
      body: {
        idSupplier: 's-1',
        idWarehouse: 'w-1',
        orderDate: '2026-01-01',
        expectedDate: '2026-01-05',
        details: [{ idProduct: ID_PRODUCT, quantityOrdered: 10, unitCost: 5 }],
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_purchase_order: 'po-1', o_purchase_order_number: 'OC-001' },
    });
  });

  it('responds 400 when details is empty (client-side P0001, never reaches Postgres)', async () => {
    const req = makeReq({
      body: {
        idSupplier: 's-1',
        idWarehouse: 'w-1',
        orderDate: '2026-01-01',
        expectedDate: '2026-01-05',
        details: [],
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('responds 400 when the supplier does not exist or is inactive (P0001 from Postgres)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El proveedor no existe o está inactivo.'));

    const req = makeReq({
      body: {
        idSupplier: 'missing',
        idWarehouse: 'w-1',
        orderDate: '2026-01-01',
        expectedDate: '2026-01-05',
        details: [{ idProduct: ID_PRODUCT, quantityOrdered: 10, unitCost: 5 }],
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });
});

describe('purchaseOrders.controller changeStatus', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the ps_change_purchase_order_status summary row', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_purchase_order: 'po-1', o_status: 'CANCELADA' }]);

    const req = makeReq({
      params: { id: 'po-1' },
      body: { newStatus: 'CANCELADA', statusReason: 'Proveedor incumplió' },
    });
    const res = makeRes();
    const next = vi.fn();

    await changeStatus(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_change_purchase_order_status($1, $2, $3)',
      ['po-1', 'CANCELADA', 'Proveedor incumplió'],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_purchase_order: 'po-1', o_status: 'CANCELADA' },
    });
  });

  it('responds 400 when the order does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La orden de compra no existe.'));

    const req = makeReq({
      params: { id: 'missing' },
      body: { newStatus: 'CANCELADA' },
    });
    const res = makeRes();
    const next = vi.fn();

    await changeStatus(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
