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
  getById,
  getFilters,
  remove,
  setAvailability,
  toggleStatus,
  update,
} from '@/controllers/inventory/products.controller';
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

describe('products.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_product_by_id_full result', async () => {
    const product = { id_product: 'p-1', name: 'Hamburguesa' };
    mockedQuery.mockResolvedValueOnce([{ result: product }]);

    const req = makeReq({ params: { id: 'p-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: product });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the product does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El producto seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { id: 'p-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('products.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_products_filters rows', async () => {
    const rows = [
      {
        id_product: 'p-1',
        product_code: 'COD-1',
        name: 'Hamburguesa',
        category_name: 'Platillos',
        product_type: 'PLATILLO',
        price: 50,
        cost: 20,
        is_available: true,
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

describe('products.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created product id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'p-1' }]);

    const req = makeReq({
      body: {
        idCategory: 'c-1',
        productCode: 'COD-1',
        name: 'Hamburguesa',
        description: 'Con queso',
        productType: 'PLATILLO',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'p-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when product_type is invalid (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('product_type inválido. Valores permitidos: PLATILLO, INSUMO, REVENTA.'),
    );

    const req = makeReq({
      body: {
        idCategory: 'c-1',
        productCode: 'COD-1',
        name: 'Hamburguesa',
        description: 'Con queso',
        productType: 'BEBIDA',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the category does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La categoría seleccionada no existe.'));

    const req = makeReq({
      body: {
        idCategory: 'missing',
        productCode: 'COD-1',
        name: 'Hamburguesa',
        description: 'Con queso',
        productType: 'INSUMO',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when a PLATILLO is missing its preparation station (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Un platillo requiere estación de preparación.'),
    );

    const req = makeReq({
      body: {
        idCategory: 'c-1',
        productCode: 'COD-1',
        name: 'Hamburguesa',
        description: 'Con queso',
        productType: 'PLATILLO',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when price/cost are missing for a non-service product (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Precio y costo son obligatorios salvo que el producto sea un servicio.'),
    );

    const req = makeReq({
      body: {
        idCategory: 'c-1',
        productCode: 'COD-1',
        name: 'Hamburguesa',
        description: 'Con queso',
        productType: 'INSUMO',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the product_code is already in use (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Ya existe un producto con el código: COD-1'),
    );

    const req = makeReq({
      body: {
        idCategory: 'c-1',
        productCode: 'COD-1',
        name: 'Hamburguesa',
        description: 'Con queso',
        productType: 'INSUMO',
        price: 10,
        cost: 5,
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('products.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated product id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'p-1' }]);

    const req = makeReq({ params: { id: 'p-1' }, body: { name: 'Hamburguesa doble' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'p-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the product does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El producto seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { name: 'X' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the new category does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La categoría seleccionada no existe.'));

    const req = makeReq({ params: { id: 'p-1' }, body: { idCategory: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('products.controller toggleStatus', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the toggled status row', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_product: 'p-1', o_is_active: false }]);

    const req = makeReq({ params: { id: 'p-1' }, body: { isActive: false } });
    const res = makeRes();
    const next = vi.fn();

    await toggleStatus(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_product: 'p-1', o_is_active: false },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the product does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El producto seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { isActive: false } });
    const res = makeRes();
    const next = vi.fn();

    await toggleStatus(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('products.controller setAvailability', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the toggled availability row', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_product: 'p-1', o_is_available: false }]);

    const req = makeReq({ params: { id: 'p-1' }, body: { isAvailable: false } });
    const res = makeRes();
    const next = vi.fn();

    await setAvailability(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_product: 'p-1', o_is_available: false },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the product does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El producto seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { isAvailable: false } });
    const res = makeRes();
    const next = vi.fn();

    await setAvailability(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('products.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the deleted product row', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_product: 'p-1' }]);

    const req = makeReq({ params: { id: 'p-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_product: 'p-1' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the product does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El producto seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
