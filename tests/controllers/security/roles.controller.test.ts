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
  getPermissionsCatalog,
  remove,
  update,
} from '@/controllers/security/roles.controller';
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

describe('roles.controller getPermissionsCatalog', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_permissions_catalog rows', async () => {
    const rows = [
      {
        id_permission: 'p-1',
        permission_code: 'ROLES_CREATE',
        name_permission: 'Crear roles',
        descriptions: null,
        module: 'ROLES',
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getPermissionsCatalog(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getPermissionsCatalog(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('roles.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_role_by_id_full JSON payload', async () => {
    const roleFull = {
      id_role: 'r-1',
      role_code: 'ADMIN',
      role_name: 'Administrador',
      description: 'Rol con acceso total',
      state: true,
      permission_codes: ['ROLES_CREATE', 'ROLES_DELETE'],
    };
    mockedQuery.mockResolvedValueOnce([{ result: roleFull }]);

    const req = makeReq({ params: { id: 'r-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: roleFull });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 (not 401) when the role does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El rol seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      status: 400,
      data: null,
      message: 'El rol seleccionado no existe.',
    });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('roles.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_roles_filters rows (including total_count)', async () => {
    const rows = [
      {
        id_role: 'r-1',
        role_code: 'ADMIN',
        role_name: 'Administrador',
        description: 'Rol con acceso total',
        state: true,
        permission_count: '5',
        user_count: '2',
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

describe('roles.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_role}', async () => {
    const created = { o_id_role: 'r-1' };
    mockedQuery.mockResolvedValueOnce([created]);

    const req = makeReq({ body: { roleCode: 'CASHIER', roleName: 'Cajero' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: created });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the role_code is already taken (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('Ya existe un rol con el código: CASHIER'));

    const req = makeReq({ body: { roleCode: 'CASHIER', roleName: 'Cajero' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('roles.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_role}', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_role: 'r-1' }]);

    const req = makeReq({ params: { id: 'r-1' }, body: { roleName: 'Cajero Senior' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_role: 'r-1' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the role does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El rol seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { roleName: 'Cajero' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('roles.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_role}', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_role: 'r-1' }]);

    const req = makeReq({ params: { id: 'r-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_role: 'r-1' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the role has assigned users (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede eliminar el rol: tiene usuarios asignados.'),
    );

    const req = makeReq({ params: { id: 'r-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
