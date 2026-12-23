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
  assignUser,
  create,
  list,
  remove,
  update,
} from '@/controllers/cashRegisters/cashRegisters.controller';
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

const ID_BRANCH = '11111111-1111-4111-a111-111111111111';
const ID_CASH_REGISTER = '22222222-2222-4222-a222-222222222222';
const ID_USER = '33333333-3333-4333-a333-333333333333';
const ID_CASH_REGISTER_USER = '44444444-4444-4444-a444-444444444444';

describe('cashRegisters.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_cash_registers_filters rows', async () => {
    const rows = [
      {
        id_cash_register: ID_CASH_REGISTER,
        name: 'Caja 1',
        id_branch: ID_BRANCH,
        arqueo_obligatorio: false,
        is_active: true,
        has_open_session: false,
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

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('cashRegisters.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_CASH_REGISTER }]);

    const req = makeReq({ body: { idBranch: ID_BRANCH, name: 'Caja 1' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_cash_register: ID_CASH_REGISTER },
    });
  });

  it('responds 400 when the cash register name already exists in the branch (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Ya existe una caja con ese nombre en la sucursal.'),
    );

    const req = makeReq({ body: { idBranch: ID_BRANCH, name: 'Caja 1' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('cashRegisters.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the update message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Caja actualizada correctamente.' }]);

    const req = makeReq({ params: { id: ID_CASH_REGISTER }, body: { isActive: false } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Caja actualizada correctamente.' },
    });
  });

  it('responds 400 when the cash register does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La caja no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: {} });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('cashRegisters.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the deletion message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Caja eliminada correctamente.' }]);

    const req = makeReq({ params: { id: ID_CASH_REGISTER } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Caja eliminada correctamente.' },
    });
  });

  it('responds 400 when the cash register has an open session (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede eliminar: la caja tiene una sesión abierta.'),
    );

    const req = makeReq({ params: { id: ID_CASH_REGISTER } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('cashRegisters.controller assignUser', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the assignment id, taking assignedBy from req.auth.idUser (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_CASH_REGISTER_USER }]);

    const req = makeReq({
      params: { id: ID_CASH_REGISTER },
      body: { idUser: ID_USER, observations: 'Turno mañana' },
    });
    const res = makeRes();
    const next = vi.fn();

    await assignUser(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_assign_cash_register_user($1, $2, $3, $4) AS result',
      [ID_CASH_REGISTER, ID_USER, 'u-1', 'Turno mañana'],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_cash_register_user: ID_CASH_REGISTER_USER },
    });
  });

  it('responds 400 when the user does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El usuario no existe.'));

    const req = makeReq({ params: { id: ID_CASH_REGISTER }, body: { idUser: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await assignUser(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
