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

import { create, voidClosure } from '@/controllers/cashRegisters/cashClosures.controller';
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

function makeReq(opts: { params?: Record<string, string>; body?: unknown }): Request {
  return {
    params: opts.params ?? {},
    body: opts.body,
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
const ID_CLOSURE = '77777777-7777-4777-a777-777777777777';

describe('cashClosures.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the closure id, taking closedBy from req.auth.idUser (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_CLOSURE }]);

    const req = makeReq({ body: { idCashRegisterSession: ID_SESSION, cashCounted: 500 } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_create_cash_closure($1, $2, $3, $4) AS result',
      [ID_SESSION, 500, 'u-1', null],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_cash_closure: ID_CLOSURE },
    });
  });

  it('responds 400 when the cash counted amount is invalid (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('El monto contado debe ser mayor o igual a cero.'),
    );

    const req = makeReq({ body: { idCashRegisterSession: ID_SESSION, cashCounted: -1 } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('cashClosures.controller voidClosure', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the void message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Arqueo anulado correctamente.' }]);

    const req = makeReq({ params: { id: ID_CLOSURE }, body: { reason: 'Error de digitación' } });
    const res = makeRes();
    const next = vi.fn();

    await voidClosure(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_void_cash_closure($1, $2) AS result',
      [ID_CLOSURE, 'Error de digitación'],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Arqueo anulado correctamente.' },
    });
  });

  it('responds 400 when the closure does not exist or is already voided (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El arqueo no existe o ya fue anulado.'));

    const req = makeReq({ params: { id: ID_CLOSURE }, body: { reason: 'Error de digitación' } });
    const res = makeRes();
    const next = vi.fn();

    await voidClosure(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
