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

import { create, getById, getFilters, remove, update } from '@/controllers/security/fiscalAuthorizations.controller';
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

describe('fiscalAuthorizations.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_fiscal_authorization_by_id row', async () => {
    const row = {
      id_fiscal_authorization: 'f-1',
      id_branch: 'b-1',
      document_type: 'FACTURA',
      cai: 'ABCD12-3456EF-789012-345678-ABCD12-34',
      establishment_number: '001',
      emission_point: '001',
      register_number: '01',
      range_start: '00000001',
      range_end: '00001000',
      authorization_date: '2026-01-01',
      expiration_date: '2027-01-01',
      is_active: true,
      notes: null,
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const req = makeReq({ params: { id: 'f-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: row });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { id: 'f-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('fiscalAuthorizations.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_fiscal_authorizations_filters rows', async () => {
    const rows = [
      {
        id_fiscal_authorization: 'f-1',
        id_branch: 'b-1',
        document_type: 'FACTURA',
        cai: 'ABCD12-3456EF-789012-345678-ABCD12-34',
        range_start: '00000001',
        range_end: '00001000',
        expiration_date: '2027-01-01',
        is_active: true,
        is_expired: false,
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

describe('fiscalAuthorizations.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created fiscal authorization id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'f-1' }]);

    const req = makeReq({
      body: {
        idBranch: 'b-1',
        cai: 'ABCD12-3456EF-789012-345678-ABCD12-34',
        establishmentNumber: '001',
        emissionPoint: '001',
        registerNumber: '01',
        rangeStart: '1',
        rangeEnd: '1000',
        authorizationDate: '2026-01-01',
        expirationDate: '2027-01-01',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'f-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the range is invalid (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('El rango autorizado es inválido (el final debe ser mayor o igual al inicio).'),
    );

    const req = makeReq({
      body: {
        idBranch: 'b-1',
        cai: 'ABCD12-3456EF-789012-345678-ABCD12-34',
        establishmentNumber: '001',
        emissionPoint: '001',
        registerNumber: '01',
        rangeStart: '1000',
        rangeEnd: '1',
        authorizationDate: '2026-01-01',
        expirationDate: '2027-01-01',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('fiscalAuthorizations.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated fiscal authorization id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'f-1' }]);

    const req = makeReq({ params: { id: 'f-1' }, body: { isActive: false } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'f-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the fiscal authorization does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La autorización fiscal (CAI) no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { isActive: false } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('fiscalAuthorizations.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the deleted fiscal authorization id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'f-1' }]);

    const req = makeReq({ params: { id: 'f-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'f-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the fiscal authorization does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La autorización fiscal (CAI) no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
