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
  getFilters,
  remove,
  update,
} from '@/controllers/inventory/internalLocations.controller';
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

describe('internalLocations.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_internal_locations rows', async () => {
    const rows = [
      {
        id_internal_location: 'loc-1',
        name: 'General',
        code: 'GEN',
        is_default_holding: true,
        is_active: true,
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

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getFilters(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('internalLocations.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created internal location id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'loc-1' }]);

    const req = makeReq({ body: { idWarehouse: 'w-1', name: 'Cava', code: 'CAV' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'loc-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the warehouse does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El almacén no existe.'));

    const req = makeReq({ body: { idWarehouse: 'missing', name: 'Cava', code: 'CAV' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('internalLocations.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([
      { result: 'Ubicación interna actualizada correctamente.' },
    ]);

    const req = makeReq({ params: { id: 'loc-1' }, body: { name: 'Cava 2' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Ubicación interna actualizada correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the internal location does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La ubicación interna no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { name: 'X' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('internalLocations.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([
      { result: 'Ubicación interna eliminada correctamente.' },
    ]);

    const req = makeReq({ params: { id: 'loc-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Ubicación interna eliminada correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when attempting to delete the default-holding location (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede eliminar la ubicación default-holding del almacén.'),
    );

    const req = makeReq({ params: { id: 'loc-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
