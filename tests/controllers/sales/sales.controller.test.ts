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

import { getById, list, register } from '@/controllers/sales/sales.controller';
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

function makeReq(opts: { params?: Record<string, string>; body?: unknown; query?: unknown }): Request {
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

const ID_ORDER = '11111111-1111-4111-a111-111111111111';
const ID_SESSION = '33333333-3333-4333-a333-333333333333';
const ID_PAYMENT_METHOD = '44444444-4444-4444-a444-444444444444';
const ID_SALE = '55555555-5555-4555-a555-555555555555';

describe('sales.controller register', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the register-sale row, taking idUser from req.auth.idUser (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([
      {
        o_id_sale: ID_SALE,
        o_sales_code: 'V-20261222120000',
        o_change_due: 0,
        o_id_fiscal_invoice: null,
        o_invoice_number: null,
      },
    ]);

    const req = makeReq({
      body: {
        idOrder: ID_ORDER,
        idCashRegisterSession: ID_SESSION,
        payments: [{ idPaymentMethod: ID_PAYMENT_METHOD, amount: 100 }],
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await register(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM sales.ps_register_sale($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
      [
        ID_ORDER,
        'u-1',
        ID_SESSION,
        JSON.stringify([
          { id_payment_method: ID_PAYMENT_METHOD, amount: 100, amount_tendered: null, reference: null },
        ]),
        null,
        null,
        null,
        null,
        null,
        null,
      ],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: {
        o_id_sale: ID_SALE,
        o_sales_code: 'V-20261222120000',
        o_change_due: 0,
        o_id_fiscal_invoice: null,
        o_invoice_number: null,
      },
    });
  });

  it('responds 400 when the order no longer admits payment (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La orden ya no admite cobro en su estado actual.'));

    const req = makeReq({
      body: {
        idOrder: ID_ORDER,
        idCashRegisterSession: ID_SESSION,
        payments: [{ idPaymentMethod: ID_PAYMENT_METHOD, amount: 100 }],
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await register(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when payments is empty (client-side P0001, before reaching Postgres)', async () => {
    const req = makeReq({
      body: { idOrder: ID_ORDER, idCashRegisterSession: ID_SESSION, payments: [] },
    });
    const res = makeRes();
    const next = vi.fn();

    await register(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockedQuery).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});

describe('sales.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the full sale json', async () => {
    const saleFull = { id_sale: ID_SALE, sales_code: 'V-20261222120000' };
    mockedQuery.mockResolvedValueOnce([{ result: saleFull }]);

    const req = makeReq({ params: { id: ID_SALE } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith('SELECT sales.fn_get_sale_by_id_full($1) AS result', [
      ID_SALE,
    ]);
    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: saleFull });
  });

  it('responds 400 when the sale does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La venta seleccionada no existe.'));

    const req = makeReq({ params: { id: ID_SALE } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('sales.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_sales_filters rows', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    const req = makeReq({ query: { idCashRegisterSession: ID_SESSION } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: [] });
    expect(next).not.toHaveBeenCalled();
  });
});
