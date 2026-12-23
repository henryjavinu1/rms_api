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
  close,
  forceClose,
  getActiveSession,
  getExpectedAmount,
  getMovementsDetail,
  getPendingBeforeClose,
  getSalesByPaymentMethod,
  list,
  open,
} from '@/controllers/cashRegisters/sessions.controller';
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

const ID_CASH_REGISTER = '22222222-2222-4222-a222-222222222222';
const ID_SESSION = '55555555-5555-4555-a555-555555555555';

describe('sessions.controller getActiveSession', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_active_session rows', async () => {
    const rows = [
      {
        id_cash_register_session: ID_SESSION,
        id_user: 'u-1',
        nick_name: 'henry',
        opened_at: '2026-12-01T08:00:00.000Z',
        opening_amount: 100,
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { idCashRegister: ID_CASH_REGISTER } });
    const res = makeRes();
    const next = vi.fn();

    await getActiveSession(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_active_session($1)',
      [ID_CASH_REGISTER],
    );
    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idCashRegister: ID_CASH_REGISTER } });
    const res = makeRes();
    const next = vi.fn();

    await getActiveSession(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('sessions.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_sessions_filters rows', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    const req = makeReq({ query: { idCashRegister: ID_CASH_REGISTER } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: [] });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('sessions.controller open', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the session id, taking idUser from req.auth.idUser (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_SESSION }]);

    const req = makeReq({ body: { idCashRegister: ID_CASH_REGISTER, openingAmount: 100 } });
    const res = makeRes();
    const next = vi.fn();

    await open(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_open_cash_register_session($1, $2, $3, $4) AS result',
      [ID_CASH_REGISTER, 'u-1', 100, null],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_cash_register_session: ID_SESSION },
    });
  });

  it('responds 400 when the cash register already has an open session (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La caja ya tiene una sesión abierta.'));

    const req = makeReq({ body: { idCashRegister: ID_CASH_REGISTER, openingAmount: 100 } });
    const res = makeRes();
    const next = vi.fn();

    await open(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('sessions.controller getExpectedAmount', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the expected amount', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 350.75 }]);

    const req = makeReq({ params: { id: ID_SESSION } });
    const res = makeRes();
    const next = vi.fn();

    await getExpectedAmount(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { expected_amount: 350.75 },
    });
  });

  it('responds 400 when the session does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La sesión de caja no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getExpectedAmount(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('sessions.controller getPendingBeforeClose', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_pending_before_close rows', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    const req = makeReq({ params: { id: ID_SESSION } });
    const res = makeRes();
    const next = vi.fn();

    await getPendingBeforeClose(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: [] });
  });
});

describe('sessions.controller close', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the close message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Sesión cerrada correctamente.' }]);

    const req = makeReq({ params: { id: ID_SESSION }, body: { closingAmount: 200 } });
    const res = makeRes();
    const next = vi.fn();

    await close(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Sesión cerrada correctamente.' },
    });
  });

  it('responds 400 when there are pending orders (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede cerrar la caja: hay 2 orden(es) con pago parcial o domicilios sin liquidar.'),
    );

    const req = makeReq({ params: { id: ID_SESSION }, body: { closingAmount: 200 } });
    const res = makeRes();
    const next = vi.fn();

    await close(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('sessions.controller forceClose', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the force-close message, taking adminUser from req.auth.idUser (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Sesión cerrada de forma forzada.' }]);

    const req = makeReq({
      params: { id: ID_SESSION },
      body: { closingAmount: 50, reason: 'Empleado no se presentó' },
    });
    const res = makeRes();
    const next = vi.fn();

    await forceClose(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_force_close_session($1, $2, $3, $4) AS result',
      [ID_SESSION, 50, 'Empleado no se presentó', 'u-1'],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Sesión cerrada de forma forzada.' },
    });
  });

  it('responds 400 when the reason is missing (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El motivo del cierre forzado es obligatorio.'));

    const req = makeReq({ params: { id: ID_SESSION }, body: { closingAmount: 50, reason: '' } });
    const res = makeRes();
    const next = vi.fn();

    await forceClose(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('sessions.controller getMovementsDetail', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_session_movements_detail rows', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    const req = makeReq({ params: { id: ID_SESSION } });
    const res = makeRes();
    const next = vi.fn();

    await getMovementsDetail(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: [] });
  });
});

describe('sessions.controller getSalesByPaymentMethod', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_session_sales_by_payment_method rows', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    const req = makeReq({ params: { id: ID_SESSION } });
    const res = makeRes();
    const next = vi.fn();

    await getSalesByPaymentMethod(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: [] });
  });
});
