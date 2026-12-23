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

import { create, list, remove, update } from '@/controllers/cashRegisters/expenseCategories.controller';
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

const ID_CATEGORY = '88888888-8888-4888-a888-888888888888';

describe('expenseCategories.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_expense_categories rows', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    const req = makeReq({ query: { isActive: 'true' } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_expense_categories($1)',
      [true],
    );
    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: [] });
  });
});

describe('expenseCategories.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the category id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_CATEGORY }]);

    const req = makeReq({ body: { name: 'Servicios públicos' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_expense_category: ID_CATEGORY },
    });
  });

  it('responds 400 when the category name already exists (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Ya existe una categoría de gasto con el nombre: Servicios públicos'),
    );

    const req = makeReq({ body: { name: 'Servicios públicos' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('expenseCategories.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the update message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Categoría de gasto actualizada correctamente.' }]);

    const req = makeReq({ params: { id: ID_CATEGORY }, body: { name: 'Nuevo nombre' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Categoría de gasto actualizada correctamente.' },
    });
  });

  it('responds 400 when the category does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La categoría de gasto no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { name: 'Nuevo nombre' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('expenseCategories.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the delete message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Categoría de gasto eliminada correctamente.' }]);

    const req = makeReq({ params: { id: ID_CATEGORY } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Categoría de gasto eliminada correctamente.' },
    });
  });

  it('responds 400 when the category does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La categoría de gasto no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
