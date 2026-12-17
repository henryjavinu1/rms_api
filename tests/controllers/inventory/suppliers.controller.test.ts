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
  toggleStatus,
  update,
} from '@/controllers/inventory/suppliers.controller';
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

describe('suppliers.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_supplier_by_id_full nested object', async () => {
    const full = {
      id_supplier: 's-1',
      name: 'Distribuidora ABC',
      business_name: 'ABC S.A.',
      tax_identifier: '0801-1234-56789',
      entity_type: 'JURIDICA',
      supplier_type: 'LOCAL',
      phone: null,
      email: null,
      address: null,
      contact: null,
      country: null,
      is_active: true,
      contacts: [],
      bank_accounts: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: full }]);

    const req = makeReq({ params: { id: 's-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: full });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the supplier does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('El proveedor seleccionado no existe.'),
    );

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

    const req = makeReq({ params: { id: 's-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('suppliers.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_suppliers_filters rows', async () => {
    const rows = [
      {
        id_supplier: 's-1',
        name: 'Distribuidora ABC',
        business_name: 'ABC S.A.',
        tax_identifier: '0801-1234-56789',
        phone: null,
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

describe('suppliers.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created supplier id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 's-1' }]);

    const req = makeReq({
      body: { name: 'Distribuidora ABC', businessName: 'ABC S.A.', taxIdentifier: '0801-1234-56789' },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 's-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the tax identifier is already registered (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Ya existe un proveedor con el identificador fiscal: 0801-1234-56789'),
    );

    const req = makeReq({
      body: { name: 'Distribuidora ABC', businessName: 'ABC S.A.', taxIdentifier: '0801-1234-56789' },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('suppliers.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated supplier id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 's-1' }]);

    const req = makeReq({ params: { id: 's-1' }, body: { phone: '9999-9999' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 's-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the supplier does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El proveedor no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { phone: '9999-9999' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('suppliers.controller toggleStatus', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the toggled supplier id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 's-1' }]);

    const req = makeReq({ params: { id: 's-1' }, body: { isActive: false } });
    const res = makeRes();
    const next = vi.fn();

    await toggleStatus(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 's-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the supplier does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El proveedor no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { isActive: false } });
    const res = makeRes();
    const next = vi.fn();

    await toggleStatus(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('suppliers.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Proveedor eliminado correctamente.' }]);

    const req = makeReq({ params: { id: 's-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Proveedor eliminado correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the supplier has purchase orders registered (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede eliminar: el proveedor tiene órdenes de compra registradas.'),
    );

    const req = makeReq({ params: { id: 's-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
