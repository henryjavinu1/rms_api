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

import { create, list, remove, update } from '@/controllers/customers/customerAddresses.controller';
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

describe('customerAddresses.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_customer_addresses rows for that customer', async () => {
    const rows = [
      { id_customer_address: 'a-1', alias: 'Casa', address: 'Col. Palmira', reference: null, zone: null, is_default: true },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { idCustomer: 'c-1' } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('customerAddresses.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created address id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'a-1' }]);

    const req = makeReq({
      params: { idCustomer: 'c-1' },
      body: { alias: 'Casa', address: 'Col. Palmira' },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'a-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the customer does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El cliente seleccionado no existe.'));

    const req = makeReq({
      params: { idCustomer: 'missing' },
      body: { alias: 'Casa', address: 'Col. Palmira' },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('customerAddresses.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated address id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'a-1' }]);

    const req = makeReq({ params: { idCustomer: 'c-1', idAddress: 'a-1' }, body: { zone: 'Zona Viva' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'a-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the address does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La dirección no existe.'));

    const req = makeReq({ params: { idCustomer: 'c-1', idAddress: 'missing' }, body: { zone: 'Zona Viva' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('customerAddresses.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Dirección eliminada correctamente.' }]);

    const req = makeReq({ params: { idCustomer: 'c-1', idAddress: 'a-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Dirección eliminada correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the address does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La dirección no existe.'));

    const req = makeReq({ params: { idCustomer: 'c-1', idAddress: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idCustomer: 'c-1', idAddress: 'a-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});
