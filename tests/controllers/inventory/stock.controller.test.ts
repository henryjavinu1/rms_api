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
  createManualMovement,
  getKardexFilters,
  getKardexTotals,
  getProductStockDetail,
  getSummaryCounters,
  postMovement,
  voidManualMovement,
} from '@/controllers/inventory/stock.controller';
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

describe('stock.controller getProductStockDetail', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_product_stock_detail result', async () => {
    const detail = {
      id_product: 'p-1',
      name: 'Papa',
      total_quantity: 10,
      minimum_stock: 5,
      indicator: 'VERDE',
      by_location: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: detail }]);

    const req = makeReq({ params: { idProduct: 'p-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getProductStockDetail(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: detail });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the product does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El producto seleccionado no existe.'));

    const req = makeReq({ params: { idProduct: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getProductStockDetail(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('stock.controller getSummaryCounters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_stock_summary_counters row', async () => {
    const row = { total_products: '10', low_stock_count: '2', out_of_stock_count: '1' };
    mockedQuery.mockResolvedValueOnce([row]);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getSummaryCounters(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: row });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getSummaryCounters(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('stock.controller getKardexFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_kardex_filters rows', async () => {
    const rows = [
      {
        id_inventory_movement: 'm-1',
        inventory_movements_code: 'MOV-001',
        type: 'COMPRA',
        direction: 'IN',
        quantity: 10,
        unit_cost: 2.5,
        total_cost: 25,
        references_inv: 'MOV-001',
        status: 'POSTED',
        created_at: '2026-01-01T00:00:00.000Z',
        total_count: '1',
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { idProduct: 'p-1' }, query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getKardexFilters(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('stock.controller getKardexTotals', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_kardex_totals row', async () => {
    const row = { total_in: 100, total_out: 40, ending_stock: 60 };
    mockedQuery.mockResolvedValueOnce([row]);

    const req = makeReq({ params: { idProduct: 'p-1' }, query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getKardexTotals(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: row });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('stock.controller postMovement', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 and sources idUser from req.auth (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_inventory_movement: 'm-1', o_resulting_stock: 15, o_is_negative: false },
    ]);

    const req = makeReq({
      body: { idProduct: 'p-1', idWarehouse: 'w-1', quantity: 5, direction: 'IN', type: 'COMPRA' },
      auth: { idUser: 'u-auth' },
    });
    const res = makeRes();
    const next = vi.fn();

    await postMovement(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_post_stock_movement($1, $2, $3, $4, $5, $6, $7, $8, $9)',
      ['p-1', 'w-1', 5, 'IN', 'COMPRA', 'u-auth', null, null, null],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_inventory_movement: 'm-1', o_resulting_stock: 15, o_is_negative: false },
    });
  });

  it('responds 400 when the warehouse has no default-holding location (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('El almacén no tiene ubicación default-holding configurada.'),
    );

    const req = makeReq({
      body: { idProduct: 'p-1', idWarehouse: 'w-1', quantity: 5, direction: 'IN', type: 'COMPRA' },
    });
    const res = makeRes();
    const next = vi.fn();

    await postMovement(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('stock.controller createManualMovement', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  const ID_PRODUCT = '11111111-1111-4111-a111-111111111111';

  it('responds 200 and sources idUser from req.auth (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_document_number: 'MOV-001', o_lines_count: 1 }]);

    const req = makeReq({
      body: {
        direction: 'OUT',
        type: 'MERMA',
        idWarehouse: 'w-1',
        details: [{ idProduct: ID_PRODUCT, quantity: 2 }],
      },
      auth: { idUser: 'u-auth' },
    });
    const res = makeRes();
    const next = vi.fn();

    await createManualMovement(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_create_manual_movement($1, $2, $3, $4, $5, $6)',
      [
        'OUT',
        'MERMA',
        'w-1',
        'u-auth',
        JSON.stringify([{ id_product: ID_PRODUCT, quantity: 2, unit_cost: null }]),
        null,
      ],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_document_number: 'MOV-001', o_lines_count: 1 },
    });
  });

  it('responds 400 when details is empty (client-side P0001, never reaches Postgres)', async () => {
    const req = makeReq({
      body: { direction: 'IN', type: 'AJUSTE', idWarehouse: 'w-1', details: [] },
    });
    const res = makeRes();
    const next = vi.fn();

    await createManualMovement(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('responds 400 when the warehouse does not exist (P0001 from Postgres)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El almacén no existe.'));

    const req = makeReq({
      body: {
        direction: 'IN',
        type: 'AJUSTE',
        idWarehouse: 'missing',
        details: [{ idProduct: ID_PRODUCT, quantity: 2 }],
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await createManualMovement(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
    // confirms the Postgres-side P0001 path (not the client-side
    // validation shortcut) is what produced this 400 — details was valid.
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });
});

describe('stock.controller voidManualMovement', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 and sources idUser from req.auth (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_inventory_movement: 'm-1', o_status: 'VOIDED' }]);

    const req = makeReq({
      params: { idMovement: 'm-1' },
      body: { reason: 'Error de digitación' },
      auth: { idUser: 'u-auth' },
    });
    const res = makeRes();
    const next = vi.fn();

    await voidManualMovement(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_void_manual_movement($1, $2, $3)',
      ['m-1', 'Error de digitación', 'u-auth'],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_inventory_movement: 'm-1', o_status: 'VOIDED' },
    });
  });

  it('responds 400 when the movement does not exist or is already voided (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El movimiento no existe o ya fue anulado.'));

    const req = makeReq({
      params: { idMovement: 'missing' },
      body: { reason: 'Error de digitación' },
    });
    const res = makeRes();
    const next = vi.fn();

    await voidManualMovement(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
