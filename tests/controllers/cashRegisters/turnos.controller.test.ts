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
  assignEmployee,
  create,
  list,
  remove,
} from '@/controllers/cashRegisters/turnos.controller';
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
const ID_TURNO = '22222222-2222-4222-a222-222222222222';
const ID_USER = '33333333-3333-4333-a333-333333333333';
const ID_EMPLOYEE_TURNO = '44444444-4444-4444-a444-444444444444';

describe('turnos.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_turnos rows', async () => {
    const rows = [
      {
        id_turno: ID_TURNO,
        id_branch: ID_BRANCH,
        branch_name: 'Sucursal Centro',
        name: 'Mañana',
        start_time: '06:00:00',
        end_time: '14:00:00',
        is_active: true,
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

describe('turnos.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TURNO }]);

    const req = makeReq({
      body: { idBranch: ID_BRANCH, name: 'Mañana', startTime: '06:00', endTime: '14:00' },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_turno: ID_TURNO },
    });
  });

  it('responds 400 when the schedule overlaps an existing turno (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('El horario del turno se solapa con otro turno existente.'),
    );

    const req = makeReq({
      body: { idBranch: ID_BRANCH, name: 'Mañana', startTime: '06:00', endTime: '14:00' },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('turnos.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the deletion message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Turno eliminado correctamente.' }]);

    const req = makeReq({ params: { id: ID_TURNO } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Turno eliminado correctamente.' },
    });
  });

  it('responds 400 when the turno does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El turno no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('turnos.controller assignEmployee', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the assignment id, never touching req.auth.idUser', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_EMPLOYEE_TURNO }]);

    const req = makeReq({ params: { id: ID_TURNO }, body: { idUser: ID_USER } });
    const res = makeRes();
    const next = vi.fn();

    await assignEmployee(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_assign_employee_turno($1, $2) AS result',
      [ID_USER, ID_TURNO],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_employee_turno: ID_EMPLOYEE_TURNO },
    });
  });

  it('responds 400 when the turno does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El turno no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { idUser: ID_USER } });
    const res = makeRes();
    const next = vi.fn();

    await assignEmployee(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
