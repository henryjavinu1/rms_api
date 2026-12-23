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
  getPositions,
  getWithoutUser,
  remove,
  toggleStatus,
  update,
} from '@/controllers/security/employees.controller';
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

describe('employees.controller getPositions', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_positions rows', async () => {
    const rows = [{ id_position: 'p-1', name: 'Cajero', description: null }];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await getPositions(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await getPositions(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('employees.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_employee_by_id_full JSON payload', async () => {
    const employeeFull = {
      id_employee: 'e-1',
      id_branch: 'b-1',
      dni: '0801199912345',
      first_name: 'Henry',
      second_name: null,
      first_surname: 'Javier',
      second_surname: null,
      address: 'Col. Centro',
      email: 'henry@example.com',
      phone: '99999999',
      active_status: true,
      id_position: 'p-1',
      position_name: 'Cajero',
      has_user: false,
    };
    mockedQuery.mockResolvedValueOnce([{ result: employeeFull }]);

    const req = makeReq({ params: { id: 'e-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: employeeFull });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 (not 401) when the employee does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El empleado seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      status: 400,
      data: null,
      message: 'El empleado seleccionado no existe.',
    });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('employees.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_employees_filters rows (including total_count)', async () => {
    const rows = [
      {
        id_employee: 'e-1',
        dni: '0801199912345',
        full_name: 'Henry Javier',
        id_branch: 'b-1',
        branch_name: 'Sucursal Centro',
        id_position: 'p-1',
        position_name: 'Cajero',
        phone: '99999999',
        email: 'henry@example.com',
        active_status: true,
        has_user: false,
        created_at: '2026-01-01T00:00:00.000Z',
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

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getFilters(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('employees.controller getWithoutUser', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_employees_without_user rows', async () => {
    const rows = [{ id_employee: 'e-1', full_name: 'Henry Javier', dni: '0801199912345' }];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await getWithoutUser(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('employees.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_employee}', async () => {
    const created = { o_id_employee: 'e-1' };
    mockedQuery.mockResolvedValueOnce([created]);

    const req = makeReq({
      body: {
        idBranch: 'b-1',
        dni: '0801199912345',
        firstName: 'Henry',
        firstSurname: 'Javier',
        address: 'Col. Centro',
        email: 'henry@example.com',
        phone: '99999999',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: created });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the dni is already taken (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Ya existe un empleado con el DNI: 0801199912345'),
    );

    const req = makeReq({
      body: {
        idBranch: 'b-1',
        dni: '0801199912345',
        firstName: 'Henry',
        firstSurname: 'Javier',
        address: 'Col. Centro',
        email: 'henry@example.com',
        phone: '99999999',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('employees.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_employee}', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_employee: 'e-1' }]);

    const req = makeReq({ params: { id: 'e-1' }, body: { phone: '88888888' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_employee: 'e-1' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the employee does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El empleado seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { phone: '88888888' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('employees.controller toggleStatus', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_employee, o_active_status}', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_employee: 'e-1', o_active_status: false }]);

    const req = makeReq({ params: { id: 'e-1' }, body: { activeStatus: false } });
    const res = makeRes();
    const next = vi.fn();

    await toggleStatus(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_employee: 'e-1', o_active_status: false },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the employee does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El empleado seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { activeStatus: false } });
    const res = makeRes();
    const next = vi.fn();

    await toggleStatus(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('employees.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_employee}', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_employee: 'e-1' }]);

    const req = makeReq({ params: { id: 'e-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_employee: 'e-1' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the employee has an associated user (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede eliminar el empleado: tiene un usuario asociado.'),
    );

    const req = makeReq({ params: { id: 'e-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
