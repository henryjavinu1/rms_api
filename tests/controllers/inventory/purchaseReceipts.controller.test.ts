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
  create,
  getById,
  listByOrder,
} from '@/controllers/inventory/purchaseReceipts.controller';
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

describe('purchaseReceipts.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_purchase_receipt_by_id_full result', async () => {
    const full = {
      id_purchase_receipt: 'pr-1',
      receipt_number: 'REC-001',
      status: 'POSTED',
      details: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: full }]);

    const req = makeReq({ params: { id: 'pr-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: full });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the receipt does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La recepción no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('purchaseReceipts.controller listByOrder', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_purchase_receipts_by_order rows', async () => {
    const rows = [
      {
        id_purchase_receipt: 'pr-1',
        receipt_number: 'REC-001',
        receipt_date: '2026-01-10',
        supplier_invoice: null,
        status: 'POSTED',
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { idPurchaseOrder: 'po-1' } });
    const res = makeRes();
    const next = vi.fn();

    await listByOrder(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_purchase_receipts_by_order($1)',
      ['po-1'],
    );
    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idPurchaseOrder: 'po-1' } });
    const res = makeRes();
    const next = vi.fn();

    await listByOrder(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('purchaseReceipts.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 and sources idUser from req.auth (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_purchase_receipt: 'pr-1', o_receipt_number: 'REC-001' },
    ]);

    const req = makeReq({
      params: { idPurchaseOrder: 'po-1' },
      body: {
        receiptDate: '2026-01-10',
        details: [{ idProduct: ID_PRODUCT, quantityReceived: 10, unitCost: 5 }],
      },
      auth: { idUser: 'u-auth' },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_create_purchase_receipt($1, $2, $3, $4, $5, $6)',
      [
        'po-1',
        '2026-01-10',
        'u-auth',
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
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_purchase_receipt: 'pr-1', o_receipt_number: 'REC-001' },
    });
  });

  it('responds 400 when details is empty (client-side P0001, never reaches Postgres)', async () => {
    const req = makeReq({
      params: { idPurchaseOrder: 'po-1' },
      body: { receiptDate: '2026-01-10', details: [] },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('responds 400 when the order is not PENDIENTE/PARCIAL (P0001 from Postgres)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('La orden debe estar PENDIENTE o PARCIAL para recibir mercadería.'),
    );

    const req = makeReq({
      params: { idPurchaseOrder: 'po-1' },
      body: {
        receiptDate: '2026-01-10',
        details: [{ idProduct: ID_PRODUCT, quantityReceived: 10, unitCost: 5 }],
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
