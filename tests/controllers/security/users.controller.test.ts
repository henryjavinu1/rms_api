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
  setState,
  toggleStatus,
  update,
} from '@/controllers/security/users.controller';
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

describe('users.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_user_by_id_full JSON payload', async () => {
    const userFull = {
      id_user: 'u-1',
      nick_name: 'henry',
      id_employee: 'e-1',
      employee_full_name: 'Henry Dev',
      id_role: 'r-1',
      role_name: 'ADMIN',
      is_active: true,
      state: 'ACTIVO',
      first_login: false,
      has_pin: true,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    };
    mockedQuery.mockResolvedValueOnce([{ result: userFull }]);

    const req = makeReq({ params: { id: 'u-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: userFull });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 (not 401) when the user does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El usuario seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      status: 400,
      data: null,
      message: 'El usuario seleccionado no existe.',
    });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('users.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_users_filters rows (including total_count)', async () => {
    const rows = [
      {
        id_user: 'u-1',
        nick_name: 'henry',
        id_employee: 'e-1',
        employee_full_name: 'Henry Dev',
        id_role: 'r-1',
        role_name: 'ADMIN',
        is_active: true,
        state: 'ACTIVO',
        first_login: false,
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

describe('users.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_user,o_nick_name,o_temp_password}', async () => {
    const created = { o_id_user: 'u-1', o_nick_name: 'hdev', o_temp_password: 'abc1234567' };
    mockedQuery.mockResolvedValueOnce([created]);

    const req = makeReq({ body: { idEmployee: 'e-1', idRole: 'r-1' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: created });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the nick_name is already taken (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Ya existe un usuario con el nombre de usuario: hdev'),
    );

    const req = makeReq({ body: { idEmployee: 'e-1', idRole: 'r-1', nickName: 'hdev' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('users.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_user}', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_user: 'u-1' }]);

    const req = makeReq({ params: { id: 'u-1' }, body: { isActive: false } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_user: 'u-1' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the role does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El rol seleccionado no existe.'));

    const req = makeReq({ params: { id: 'u-1' }, body: { idRole: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('users.controller toggleStatus', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_user,o_is_active}', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_user: 'u-1', o_is_active: false }]);

    const req = makeReq({ params: { id: 'u-1' }, body: { isActive: false } });
    const res = makeRes();
    const next = vi.fn();

    await toggleStatus(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_user: 'u-1', o_is_active: false },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the user does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El usuario seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { isActive: true } });
    const res = makeRes();
    const next = vi.fn();

    await toggleStatus(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('users.controller setState', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_user,o_state}', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_user: 'u-1', o_state: 'BLOQUEADO' }]);

    const req = makeReq({ params: { id: 'u-1' }, body: { state: 'BLOQUEADO' } });
    const res = makeRes();
    const next = vi.fn();

    await setState(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_user: 'u-1', o_state: 'BLOQUEADO' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the state is invalid (P0001 from ps_set_user_state)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('Estado inválido. Valores permitidos: ACTIVO, INACTIVO, BLOQUEADO.'),
    );

    const req = makeReq({ params: { id: 'u-1' }, body: { state: 'BOGUS' } });
    const res = makeRes();
    const next = vi.fn();

    await setState(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('users.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_user}', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_user: 'u-1' }]);

    const req = makeReq({ params: { id: 'u-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_user: 'u-1' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the user does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El usuario seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
