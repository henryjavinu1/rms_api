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
  getByPhone,
  getDefault,
  getById,
  getFilters,
  remove,
  toggleStatus,
  update,
} from '@/controllers/customers/customers.controller';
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

describe('customers.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_customer_by_id_full result', async () => {
    const full = { id_customer: 'c-1', code: 'ctjp00001', addresses: [] };
    mockedQuery.mockResolvedValueOnce([{ result: full }]);

    const req = makeReq({ params: { id: 'c-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: full });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the customer does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El cliente seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('customers.controller getByPhone', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with null data when no customer matches', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: null }]);

    const req = makeReq({ params: { phone: '00000000' } });
    const res = makeRes();
    const next = vi.fn();

    await getByPhone(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: null });
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { phone: '99999999' } });
    const res = makeRes();
    const next = vi.fn();

    await getByPhone(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('customers.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_customers_filters rows', async () => {
    const rows = [
      {
        id_customer: 'c-1',
        code: 'ctjp00001',
        full_name: 'Juan Perez',
        rtn_dni: null,
        phone: '99999999',
        email: null,
        active_status: true,
        total_count: '1',
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getFilters(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
  });
});

describe('customers.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the ps_create_customer summary row', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_customer: 'c-1', o_code: 'ctjp00001' }]);

    const req = makeReq({
      body: { firstName: 'Juan', firstSurname: 'Perez', phone: '99999999', address: 'Col. Centro' },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_customer: 'c-1', o_code: 'ctjp00001' },
    });
  });

  it('responds 400 when a required field is missing (P0001 from Postgres)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El primer nombre es obligatorio.'));

    const req = makeReq({ body: { firstSurname: 'Perez', phone: '99999999', address: 'Col. Centro' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the email is already taken (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Ya existe un cliente con el correo: juan@test.com'),
    );

    const req = makeReq({
      body: {
        firstName: 'Juan',
        firstSurname: 'Perez',
        phone: '99999999',
        address: 'Col. Centro',
        email: 'juan@test.com',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('customers.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const req = makeReq({ params: { id: 'c-1' }, body: { phone: '88888888' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_customer: 'c-1' },
    });
  });

  it('responds 400 when the customer does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El cliente seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: {} });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('customers.controller toggleStatus', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the toggled id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const req = makeReq({ params: { id: 'c-1' }, body: { activeStatus: false } });
    const res = makeRes();
    const next = vi.fn();

    await toggleStatus(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_toggle_customer_status($1, $2) AS result',
      ['c-1', false],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_customer: 'c-1' },
    });
  });

  it('responds 400 when the customer does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El cliente seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { activeStatus: true } });
    const res = makeRes();
    const next = vi.fn();

    await toggleStatus(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('customers.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the deleted id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const req = makeReq({ params: { id: 'c-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_customer: 'c-1' },
    });
  });

  it('responds 400 when the customer does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El cliente seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('customers.controller getDefault', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the default customer id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'default-c-1' }]);

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await getDefault(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_customer: 'default-c-1' },
    });
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await getDefault(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});
