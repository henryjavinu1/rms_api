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

import { list, set } from '@/controllers/inventory/productModifierGroups.controller';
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
  return { params: opts.params ?? {}, body: opts.body } as unknown as Request;
}

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe('productModifierGroups.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_product_modifier_groups rows', async () => {
    const rows = [
      { id_modifier_group: 'mg-1', name: 'Tamaño', selection_type: 'UNICA', is_required: true },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { idProduct: 'p-1' } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idProduct: 'p-1' } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('productModifierGroups.controller set', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the assigned group count', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 2 }]);

    const req = makeReq({
      params: { idProduct: 'p-1' },
      body: { idModifierGroups: ['mg-1', 'mg-2'] },
    });
    const res = makeRes();
    const next = vi.fn();

    await set(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 2 });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the product does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El producto seleccionado no existe.'));

    const req = makeReq({ params: { idProduct: 'missing' }, body: { idModifierGroups: [] } });
    const res = makeRes();
    const next = vi.fn();

    await set(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when a modifier group id in the array does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('El grupo de modificadores mg-x no existe.'),
    );

    const req = makeReq({
      params: { idProduct: 'p-1' },
      body: { idModifierGroups: ['mg-x'] },
    });
    const res = makeRes();
    const next = vi.fn();

    await set(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
