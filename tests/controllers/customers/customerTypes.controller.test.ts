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
  list,
  remove,
  update,
} from '@/controllers/customers/customerTypes.controller';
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

describe('customerTypes.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_customer_types rows', async () => {
    const rows = [
      { id_type_customer: 't-1', type_customer: 'Mayorista', observations: null, is_active: true },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('customerTypes.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'type-1' }]);

    const req = makeReq({ body: { typeCustomer: 'Mayorista' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_type_customer: 'type-1' },
    });
  });

  it('responds 400 when type_customer is missing (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El tipo de cliente es obligatorio.'));

    const req = makeReq({ body: { typeCustomer: '' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('customerTypes.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'type-1' }]);

    const req = makeReq({ params: { id: 'type-1' }, body: { isActive: false } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_type_customer: 'type-1' },
    });
  });

  it('responds 400 when the type does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El tipo de cliente no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: {} });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('customerTypes.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the deletion message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Tipo de cliente eliminado correctamente.' }]);

    const req = makeReq({ params: { id: 'type-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Tipo de cliente eliminado correctamente.' },
    });
  });

  it('responds 400 when the type is still referenced by customers (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede eliminar: hay clientes con este tipo.'),
    );

    const req = makeReq({ params: { id: 'type-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
