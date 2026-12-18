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
  cancelReservation,
  create,
  listFloor,
  markClean,
  remove,
  reserve,
  setService,
  update,
} from '@/controllers/operation/tables.controller';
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
const ID_TABLE = '33333333-3333-4333-a333-333333333333';

describe('tables.controller listFloor', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_tables_floor rows', async () => {
    const rows = [
      {
        id_table: ID_TABLE,
        id_area: 'a-1',
        area_name: 'Terraza',
        number: 5,
        name: null,
        capacity: 4,
        pos_x: null,
        pos_y: null,
        shape: null,
        status: 'DISPONIBLE',
        id_waiter: null,
        waiter_nick: null,
        id_order: null,
        guests: null,
        total: null,
        opened_at: null,
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ query: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await listFloor(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ query: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await listFloor(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('tables.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const req = makeReq({ body: { idBranch: ID_BRANCH, idArea: 'a-1', number: 5, capacity: 4 } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_table: ID_TABLE },
    });
  });

  it('responds 400 when number is already taken in the branch (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Ya existe una mesa con el número 5 en esta sucursal.'),
    );

    const req = makeReq({ body: { idBranch: ID_BRANCH, idArea: 'a-1', number: 5, capacity: 4 } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('tables.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const req = makeReq({ params: { id: ID_TABLE }, body: { capacity: 6 } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_table: ID_TABLE },
    });
  });

  it('responds 400 when the table does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La mesa no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: {} });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('tables.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the deletion message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Mesa eliminada correctamente.' }]);

    const req = makeReq({ params: { id: ID_TABLE } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Mesa eliminada correctamente.' },
    });
  });

  it('responds 400 when the table is not DISPONIBLE (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Solo se puede eliminar una mesa DISPONIBLE.'),
    );

    const req = makeReq({ params: { id: ID_TABLE } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('tables.controller reserve', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the reserved table id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const req = makeReq({
      params: { id: ID_TABLE },
      body: { customerName: 'Juan Pérez', reservationTime: '2026-12-20T19:00:00' },
    });
    const res = makeRes();
    const next = vi.fn();

    await reserve(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_table: ID_TABLE },
    });
  });

  it('responds 400 when the table is not DISPONIBLE (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Solo se puede reservar una mesa DISPONIBLE.'),
    );

    const req = makeReq({
      params: { id: ID_TABLE },
      body: { customerName: 'Juan Pérez', reservationTime: '2026-12-20T19:00:00' },
    });
    const res = makeRes();
    const next = vi.fn();

    await reserve(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('tables.controller cancelReservation', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the table id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const req = makeReq({ params: { id: ID_TABLE } });
    const res = makeRes();
    const next = vi.fn();

    await cancelReservation(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_table: ID_TABLE },
    });
  });

  it('responds 400 when the table is not reserved (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La mesa no está reservada.'));

    const req = makeReq({ params: { id: ID_TABLE } });
    const res = makeRes();
    const next = vi.fn();

    await cancelReservation(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('tables.controller markClean', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the table id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const req = makeReq({ params: { id: ID_TABLE } });
    const res = makeRes();
    const next = vi.fn();

    await markClean(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_table: ID_TABLE },
    });
  });

  it('responds 400 when the table is not in LIMPIEZA (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La mesa no está en limpieza.'));

    const req = makeReq({ params: { id: ID_TABLE } });
    const res = makeRes();
    const next = vi.fn();

    await markClean(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('tables.controller setService', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the table id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const req = makeReq({
      params: { id: ID_TABLE },
      body: { outOfService: true, reason: 'Mantenimiento' },
    });
    const res = makeRes();
    const next = vi.fn();

    await setService(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_table: ID_TABLE },
    });
  });

  it('responds 400 when trying to disable an OCUPADA table (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede deshabilitar una mesa OCUPADA.'),
    );

    const req = makeReq({ params: { id: ID_TABLE }, body: { outOfService: true } });
    const res = makeRes();
    const next = vi.fn();

    await setService(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
