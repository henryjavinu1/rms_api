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

import { create, list, remove, update } from '@/controllers/inventory/supplierContacts.controller';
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

describe('supplierContacts.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_supplier_contacts rows for that supplier', async () => {
    const rows = [{ id_contact: 'c-1', name: 'Juan Perez', phone: null, email: null, role: null }];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { idSupplier: 's-1' } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('supplierContacts.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created contact id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const req = makeReq({ params: { idSupplier: 's-1' }, body: { name: 'Juan Perez' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'c-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the supplier does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El proveedor no existe.'));

    const req = makeReq({ params: { idSupplier: 'missing' }, body: { name: 'Juan Perez' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('supplierContacts.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Contacto actualizado correctamente.' }]);

    const req = makeReq({ params: { idContact: 'c-1' }, body: { phone: '9999-9999' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Contacto actualizado correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the contact does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El contacto no existe.'));

    const req = makeReq({ params: { idContact: 'missing' }, body: { phone: '9999-9999' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('supplierContacts.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Contacto eliminado correctamente.' }]);

    const req = makeReq({ params: { idContact: 'c-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Contacto eliminado correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the contact does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El contacto no existe.'));

    const req = makeReq({ params: { idContact: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idContact: 'c-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});
