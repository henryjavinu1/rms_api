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

import { getByBranch, upsertByBranch } from '@/controllers/config/operationSettings.controller';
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

describe('operationSettings.controller getByBranch', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_operation_settings row', async () => {
    const row = {
      id_operation_setting: 'o-1',
      id_branch: 'b-1',
      currency_code: 'HNL',
      currency_symbol: 'L',
      tip_enabled: true,
      tip_percentage: '10.00',
      max_cashier_discount_pct: '0.00',
      kitchen_warning_minutes: 10,
      kitchen_late_minutes: 20,
      inventory_deduction_moment: 'AL_ENVIAR_COCINA',
      delivery_fee_default: '0.00',
      order_number_reset: 'DIARIO',
      allow_negative_stock: true,
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const req = makeReq({ params: { idBranch: 'b-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getByBranch(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: row });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 200 with null when the branch has no settings configured yet', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    const req = makeReq({ params: { idBranch: 'b-missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getByBranch(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: null });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idBranch: 'b-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getByBranch(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('operationSettings.controller upsertByBranch', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {id_operation_setting} on success', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'o-1' }]);

    const req = makeReq({ params: { idBranch: 'b-1' }, body: { currencyCode: 'HNL' } });
    const res = makeRes();
    const next = vi.fn();

    await upsertByBranch(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_operation_setting: 'o-1' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 (not 401) when the branch does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La sucursal no existe.'));

    const req = makeReq({ params: { idBranch: 'missing' }, body: {} });
    const res = makeRes();
    const next = vi.fn();

    await upsertByBranch(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      status: 400,
      data: null,
      message: 'La sucursal no existe.',
    });
    expect(next).not.toHaveBeenCalled();
  });
});
