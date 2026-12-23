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

import { create, getById, getFilters, remove, update } from '@/controllers/inventory/branch.controller';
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
  return { params: opts.params ?? {}, body: opts.body, query: opts.query } as unknown as Request;
}

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe('branch.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_branch_by_id row', async () => {
    const row = {
      id_branch: 'b-1',
      name: 'Sucursal Centro',
      address: 'Av. Principal 123',
      city: 'Lima',
      state: 'Lima',
      phone: '555-1234',
      email: 'centro@rms.com',
      responsible_id: 'e-1',
      turno_warning_lead_minutes: 15,
      is_active: true,
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const req = makeReq({ params: { id: 'b-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: row });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { id: 'b-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('branch.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_branches_filters rows', async () => {
    const rows = [
      {
        id_branch: 'b-1',
        name: 'Sucursal Centro',
        city: 'Lima',
        phone: '555-1234',
        is_active: true,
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
});

describe('branch.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created branch id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'b-1' }]);

    const req = makeReq({
      body: {
        name: 'Sucursal Centro',
        address: 'Av. Principal 123',
        city: 'Lima',
        state: 'Lima',
        phone: '555-1234',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'b-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when a required field is missing (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El nombre de la sucursal es obligatorio.'));

    const req = makeReq({
      body: { name: '', address: 'Av. Principal 123', city: 'Lima', state: 'Lima', phone: '555-1234' },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('branch.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated branch id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'b-1' }]);

    const req = makeReq({ params: { id: 'b-1' }, body: { name: 'Sucursal Norte' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'b-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the branch does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La sucursal seleccionada no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { name: 'X' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('branch.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Sucursal eliminada correctamente.' }]);

    const req = makeReq({ params: { id: 'b-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Sucursal eliminada correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the branch does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La sucursal seleccionada no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
