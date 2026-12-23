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

import { annul, create, list } from '@/controllers/cashRegisters/cashMovements.controller';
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

const ID_SESSION = '55555555-5555-4555-a555-555555555555';
const ID_MOVEMENT = '99999999-9999-4999-a999-999999999999';

describe('cashMovements.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_cash_movements_filters rows', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    const req = makeReq({ query: { idCashRegisterSession: ID_SESSION } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: [] });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('cashMovements.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the movement id, taking idUser from req.auth.idUser (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_MOVEMENT }]);

    const req = makeReq({
      body: {
        type: 'EGRESO',
        amount: 50000,
        descriptions: 'Compra de insumos',
        idCashRegisterSession: ID_SESSION,
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_create_cash_movement($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) AS result',
      ['u-1', 'EGRESO', 50000, 'Compra de insumos', ID_SESSION, null, null, null, null, null, null],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_cash_movements: ID_MOVEMENT },
    });
  });

  it('responds 400 when the cash register session is not open for a CAJA movement (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La caja no está abierta.'));

    const req = makeReq({
      body: {
        type: 'EGRESO',
        amount: 50000,
        descriptions: 'Compra de insumos',
        idCashRegisterSession: ID_SESSION,
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('cashMovements.controller annul', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the annul message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Movimiento anulado correctamente.' }]);

    const req = makeReq({ params: { id: ID_MOVEMENT }, body: { reason: 'Monto incorrecto' } });
    const res = makeRes();
    const next = vi.fn();

    await annul(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_annul_cash_movement($1, $2) AS result',
      [ID_MOVEMENT, 'Monto incorrecto'],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Movimiento anulado correctamente.' },
    });
  });

  it('responds 400 when the movement does not exist or is already annulled (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El movimiento no existe o ya está anulado.'));

    const req = makeReq({ params: { id: ID_MOVEMENT }, body: { reason: 'Monto incorrecto' } });
    const res = makeRes();
    const next = vi.fn();

    await annul(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
