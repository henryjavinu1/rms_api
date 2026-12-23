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
  getLeaves,
  getTree,
  remove,
  update,
} from '@/controllers/inventory/categories.controller';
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

describe('categories.controller getTree', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_category_tree flat array', async () => {
    const tree = [
      { id_category: 'c-1', name: 'Bebidas', parent_id: null, display_order: 0, is_active: true, depth: 0 },
    ];
    mockedQuery.mockResolvedValueOnce([{ result: tree }]);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getTree(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: tree });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getTree(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('categories.controller getLeaves', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_leaf_categories rows', async () => {
    const rows = [{ id_category: 'c-2', name: 'Gaseosas', parent_id: 'c-1' }];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await getLeaves(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('categories.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_categories_filters rows', async () => {
    const rows = [
      {
        id_category: 'c-1',
        name: 'Bebidas',
        description: null,
        parent_id: null,
        parent_name: null,
        display_order: 0,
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

describe('categories.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created category id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const req = makeReq({ body: { name: 'Bebidas' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'c-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the name is missing (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('El nombre de la categoría es obligatorio.'),
    );

    const req = makeReq({ body: { name: '' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the parent category does not exist or is inactive (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('La categoría padre no existe o está inactiva.'),
    );

    const req = makeReq({ body: { name: 'Gaseosas', parentId: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('categories.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated category confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Categoría actualizada correctamente.' }]);

    const req = makeReq({ params: { id: 'c-1' }, body: { name: 'Bebidas frías' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Categoría actualizada correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the category does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('La categoría seleccionada no existe.'),
    );

    const req = makeReq({ params: { id: 'missing' }, body: { name: 'X' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when a category is set as its own parent (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Una categoría no puede ser su propio padre.'),
    );

    const req = makeReq({ params: { id: 'c-1' }, body: { parentId: 'c-1' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('categories.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Categoría eliminada correctamente.' }]);

    const req = makeReq({ params: { id: 'c-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Categoría eliminada correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the category has subcategories (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede eliminar: tiene subcategorías.'),
    );

    const req = makeReq({ params: { id: 'c-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the category has associated products (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede eliminar: tiene productos asociados.'),
    );

    const req = makeReq({ params: { id: 'c-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
