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

import { create, getById, getFilters, remove, update } from '@/controllers/security/taxRates.controller';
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

describe('taxRates.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_tax_rate_by_id row', async () => {
    const row = {
      id_tax_rate: 't-1',
      name: 'ISV 15%',
      tax_type: 'ISV_GENERAL',
      calc_type: 'PERCENTAGE',
      percentage: '15.00',
      fixed_amount: null,
      fiscal_code: null,
      is_default: true,
      is_active: true,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const req = makeReq({ params: { id: 't-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: row });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { id: 't-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('taxRates.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_tax_rates_filters rows', async () => {
    const rows = [
      {
        id_tax_rate: 't-1',
        name: 'ISV 15%',
        tax_type: 'ISV_GENERAL',
        calc_type: 'PERCENTAGE',
        percentage: '15.00',
        fixed_amount: null,
        is_default: true,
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

describe('taxRates.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created tax rate id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 't-1' }]);

    const req = makeReq({
      body: { name: 'ISV 15%', taxType: 'ISV_GENERAL', calcType: 'PERCENTAGE', percentage: 15 },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 't-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when tax_type is invalid (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('tax_type inválido.'));

    const req = makeReq({
      body: { name: 'X', taxType: 'ISV_GENERAL', calcType: 'PERCENTAGE', percentage: 15 },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('taxRates.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Tasa de impuesto actualizada correctamente.' }]);

    const req = makeReq({ params: { id: 't-1' }, body: { name: 'ISV 18%' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Tasa de impuesto actualizada correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the tax rate does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La tasa de impuesto no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { name: 'X' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('taxRates.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Tasa de impuesto eliminada correctamente.' }]);

    const req = makeReq({ params: { id: 't-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Tasa de impuesto eliminada correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the tax rate does not exist or is already deleted (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La tasa de impuesto no existe o ya fue eliminada.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
