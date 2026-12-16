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
  changeOwnPassword,
  getMenuAccess,
  getMenuAccessSelf,
  getMenuCatalog,
  resetPassword,
  saveMenuAccess,
  setPin,
} from '@/controllers/security/users.controller';
import { query } from '@/helpers/db.helper';
import type { AuthContext } from '@/types/express';

const mockedQuery = vi.mocked(query);

interface PgError extends Error {
  code?: string;
}

function makePgError(message: string, code = 'P0001'): PgError {
  const err = new Error(message) as PgError;
  err.code = code;
  return err;
}

function makeReq(opts: {
  params?: Record<string, string>;
  body?: unknown;
  auth?: AuthContext;
}): Request {
  return {
    params: opts.params ?? {},
    body: opts.body,
    auth: opts.auth,
  } as unknown as Request;
}

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

function makeAuth(idUser: string): AuthContext {
  return { idUser, nickName: 'henry', idRole: 'r-1', permissions: [] };
}

describe('users.controller changeOwnPassword', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_user} on success', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_user: 'u-1' }]);

    const req = makeReq({
      body: { currentPassword: 'oldpass1', newPassword: 'newpass1' },
      auth: makeAuth('u-1'),
    });
    const res = makeRes();
    const next = vi.fn();

    await changeOwnPassword(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: { o_id_user: 'u-1' } });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 (not 401) when the current password is incorrect (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La contraseña actual es incorrecta.'));

    const req = makeReq({
      body: { currentPassword: 'wrong', newPassword: 'newpass1' },
      auth: makeAuth('u-1'),
    });
    const res = makeRes();
    const next = vi.fn();

    await changeOwnPassword(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('SECURITY: always calls the service with req.auth.idUser, never an id/idUser smuggled into the body', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_user: 'u-1' }]);

    // Attacker-controlled body tries to target a different user ("u-999").
    const req = makeReq({
      body: {
        currentPassword: 'oldpass1',
        newPassword: 'newpass1',
        idUser: 'u-999',
        id: 'u-999',
      },
      auth: makeAuth('u-1'),
    });
    const res = makeRes();
    const next = vi.fn();

    await changeOwnPassword(req, res, next as NextFunction);

    // The query's first bound param MUST be the JWT-derived id ("u-1"),
    // never the attacker-supplied "u-999" from the body.
    expect(mockedQuery).toHaveBeenCalledWith(expect.any(String), [
      'u-1',
      'oldpass1',
      'newpass1',
    ]);
  });
});

describe('users.controller resetPassword', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_user,o_temp_password} on success', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_user: 'u-1', o_temp_password: 'abc1234567' }]);

    const req = makeReq({ params: { id: 'u-1' }, body: {} });
    const res = makeRes();
    const next = vi.fn();

    await resetPassword(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_user: 'u-1', o_temp_password: 'abc1234567' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the user does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El usuario seleccionado no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: {} });
    const res = makeRes();
    const next = vi.fn();

    await resetPassword(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('users.controller setPin', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_user} on success', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_user: 'u-1' }]);

    const req = makeReq({ params: { id: 'u-1' }, body: { pinCode: '1234' } });
    const res = makeRes();
    const next = vi.fn();

    await setPin(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: { o_id_user: 'u-1' } });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the PIN is invalid (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('El PIN debe ser numérico y tener entre 4 y 6 dígitos.'),
    );

    const req = makeReq({ params: { id: 'u-1' }, body: { pinCode: '12' } });
    const res = makeRes();
    const next = vi.fn();

    await setPin(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('users.controller saveMenuAccess', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {o_id_user,o_total_assigned} on success', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_user: 'u-1', o_total_assigned: 2 }]);

    const req = makeReq({
      params: { id: 'u-1' },
      body: {
        menuModuleIds: [
          'c3f1a7e4-9b2d-4e5f-8a3c-1234567890ab',
          'd4f2b8e5-ac3e-4f6a-9b4d-234567890abc',
        ],
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await saveMenuAccess(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_user: 'u-1', o_total_assigned: 2 },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when a menu module id does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('El módulo de menú c3f1a7e4-9b2d-4e5f-8a3c-1234567890ab no existe.'),
    );

    const req = makeReq({
      params: { id: 'u-1' },
      body: { menuModuleIds: ['c3f1a7e4-9b2d-4e5f-8a3c-1234567890ab'] },
    });
    const res = makeRes();
    const next = vi.fn();

    await saveMenuAccess(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('users.controller getMenuAccess', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_user_menu_access rows', async () => {
    const rows = [{ id_menu_module: 'm-1' }, { id_menu_module: 'm-2' }];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { id: 'u-1' } });
    const res = makeRes();
    const next = vi.fn();

    await getMenuAccess(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('users.controller getMenuAccessSelf', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_user_menu_access_self rows for the authenticated user', async () => {
    const rows = [{ code: 'DASHBOARD' }, { code: 'USERS' }];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ auth: makeAuth('u-1') });
    const res = makeRes();
    const next = vi.fn();

    await getMenuAccessSelf(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('SECURITY: always queries with req.auth.idUser, never an id taken from params/body', async () => {
    mockedQuery.mockResolvedValueOnce([{ code: 'DASHBOARD' }]);

    const req = makeReq({
      params: { id: 'u-999' },
      body: { idUser: 'u-999' },
      auth: makeAuth('u-1'),
    });
    const res = makeRes();
    const next = vi.fn();

    await getMenuAccessSelf(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(expect.any(String), ['u-1']);
  });
});

describe('users.controller getMenuCatalog', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_menu_catalog rows, zero params passed to the query', async () => {
    const rows = [
      {
        id_menu_module: 'm-1',
        code: 'DASHBOARD',
        name: 'Dashboard',
        icon: 'home',
        id_parent: null,
        path: '/dashboard',
        sort_order: 1,
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await getMenuCatalog(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(mockedQuery).toHaveBeenCalledWith(expect.any(String));
    expect(next).not.toHaveBeenCalled();
  });
});
