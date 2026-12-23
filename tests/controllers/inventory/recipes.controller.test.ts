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
  getByProduct,
  getCost,
  getUsage,
  recalculateCosts,
  upsert,
} from '@/controllers/inventory/recipes.controller';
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

describe('recipes.controller getByProduct', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_recipe_by_product result', async () => {
    const recipe = { id_recipe: 'r-1', id_product: 'p-1', yield_portions: 4, notes: null, items: [] };
    mockedQuery.mockResolvedValueOnce([{ result: recipe }]);

    const req = makeReq({ params: { idProduct: 'p-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getByProduct(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: recipe });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the underlying call fails with P0001', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El producto no existe o no es de tipo PLATILLO.'));

    const req = makeReq({ params: { idProduct: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getByProduct(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idProduct: 'p-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getByProduct(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('recipes.controller getCost', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_calculate_recipe_cost result (scalar numeric)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 12.5 }]);

    const req = makeReq({ params: { idRecipe: 'r-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getCost(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 12.5 });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the recipe has no valid unit conversion (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No existe conversión de unidad para calcular el costo de la receta.'),
    );

    const req = makeReq({ params: { idRecipe: 'r-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getCost(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('recipes.controller upsert', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the upserted recipe id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'r-1' }]);

    const req = makeReq({
      params: { idProduct: 'p-1' },
      body: { yieldPortions: 4, notes: 'Receta base' },
    });
    const res = makeRes();
    const next = vi.fn();

    await upsert(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'r-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the product does not exist or is not PLATILLO (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El producto no existe o no es de tipo PLATILLO.'));

    const req = makeReq({ params: { idProduct: 'missing' }, body: {} });
    const res = makeRes();
    const next = vi.fn();

    await upsert(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when an ingredient does not exist or is not INSUMO (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('El insumo 11111111-1111-1111-1111-111111111111 no existe o no es de tipo INSUMO.'),
    );

    const req = makeReq({
      params: { idProduct: 'p-1' },
      body: {
        items: [
          {
            idIngredient: '11111111-1111-1111-1111-111111111111',
            idUnit: '22222222-2222-2222-2222-222222222222',
            quantity: 2,
          },
        ],
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await upsert(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when items has an invalid shape, never querying the db', async () => {
    const req = makeReq({
      params: { idProduct: 'p-1' },
      body: { items: [{ idIngredient: 'not-a-uuid', idUnit: 'also-not-a-uuid', quantity: 2 }] },
    });
    const res = makeRes();
    const next = vi.fn();

    await upsert(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockedQuery).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});

describe('recipes.controller recalculateCosts', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the recalculation summary row', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_updated_count: 7 }]);

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await recalculateCosts(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_updated_count: 7 },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await recalculateCosts(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('recipes.controller getUsage', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_recipe_usage rows', async () => {
    const rows = [{ id_product: 'p-1', product_name: 'Hamburguesa', quantity: 0.2, unit_abbr: 'kg' }];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { idIngredient: 'ing-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getUsage(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idIngredient: 'ing-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getUsage(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});
