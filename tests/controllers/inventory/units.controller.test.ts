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
  createConversion,
  getById,
  getConversions,
  getFilters,
  remove,
  removeConversion,
  update,
} from '@/controllers/inventory/units.controller';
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

describe('units.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_unit_by_id row', async () => {
    const row = {
      id_unit: 'u-1',
      name: 'Kilogramo',
      abbreviation: 'kg',
      description: null,
      type: 'PESO',
      is_active: true,
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const req = makeReq({ params: { id: 'u-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: row });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { id: 'u-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('units.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_units_filters rows', async () => {
    const rows = [
      {
        id_unit: 'u-1',
        name: 'Kilogramo',
        abbreviation: 'kg',
        type: 'PESO',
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

describe('units.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created unit id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'u-1' }]);

    const req = makeReq({ body: { name: 'Kilogramo', abbreviation: 'kg' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'u-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when a required field is missing (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El nombre de la unidad es obligatorio.'));

    const req = makeReq({ body: { name: '', abbreviation: 'kg' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('units.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated unit confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Unidad actualizada correctamente.' }]);

    const req = makeReq({ params: { id: 'u-1' }, body: { name: 'Kilo' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Unidad actualizada correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the unit does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La unidad seleccionada no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { name: 'X' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('units.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Unidad eliminada correctamente.' }]);

    const req = makeReq({ params: { id: 'u-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Unidad eliminada correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when there are products using the unit (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede eliminar: hay productos que usan esta unidad.'),
    );

    const req = makeReq({ params: { id: 'u-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('units.controller getConversions', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_unit_conversions rows', async () => {
    const rows = [
      {
        id_unit_conversion: 'c-1',
        from_unit: 'u-1',
        from_abbr: 'kg',
        to_unit: 'u-2',
        to_abbr: 'g',
        factor: '1000',
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getConversions(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('units.controller createConversion', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created conversion id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const req = makeReq({ body: { fromUnit: 'u-1', toUnit: 'u-2', factor: 1000 } });
    const res = makeRes();
    const next = vi.fn();

    await createConversion(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'c-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the conversion already exists (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Ya existe una conversión entre estas dos unidades.'),
    );

    const req = makeReq({ body: { fromUnit: 'u-1', toUnit: 'u-2', factor: 1000 } });
    const res = makeRes();
    const next = vi.fn();

    await createConversion(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('units.controller removeConversion', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Conversión eliminada correctamente.' }]);

    const req = makeReq({ params: { id: 'c-1' } });
    const res = makeRes();
    const next = vi.fn();

    await removeConversion(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Conversión eliminada correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the conversion does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La conversión no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await removeConversion(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
