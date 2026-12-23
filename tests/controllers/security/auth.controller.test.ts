import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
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

import { login, loginByPin } from '@/controllers/security/auth.controller';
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

function makeReq(body: unknown): Request {
  return { body } as Request;
}

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe('auth.controller login', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {token,user} and signs a JWT payload with EXACTLY idUser/nickName/idRole', async () => {
    const fnLoginResult = {
      id_user: 'u-1',
      nick_name: 'henry',
      id_employee: 'e-1',
      employee_full_name: 'Henry Dev',
      id_role: 'r-1',
      role_name: 'ADMIN',
      first_login: false,
      permissions: ['inventory.read'],
      menu_codes: ['DASHBOARD'],
    };
    mockedQuery.mockResolvedValueOnce([{ result: fnLoginResult }]);

    const req = makeReq({ nickName: 'henry', password: 'secret' });
    const res = makeRes();
    const next = vi.fn();

    await login(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledOnce();
    const payloadArg = (res.json as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(payloadArg.success).toBe(true);
    expect(payloadArg.data.user).toEqual(fnLoginResult);

    const decoded = jwt.verify(payloadArg.data.token, process.env.JWT_SECRET as string) as Record<
      string,
      unknown
    >;
    delete decoded.iat;
    delete decoded.exp;
    expect(decoded).toEqual({ idUser: 'u-1', nickName: 'henry', idRole: 'r-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 401 without leaking raw Postgres error detail when credentials are wrong (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('Usuario o contraseña incorrectos.'));

    const req = makeReq({ nickName: 'henry', password: 'wrong' });
    const res = makeRes();
    const next = vi.fn();

    await login(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(401);
    const bodyArg = (res.json as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(bodyArg).toEqual({
      success: false,
      status: 401,
      data: null,
      message: 'Usuario o contraseña incorrectos.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next() instead of responding 401', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ nickName: 'henry', password: 'secret' });
    const res = makeRes();
    const next = vi.fn();

    await login(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('auth.controller loginByPin', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with {token,user} and signs a JWT payload with EXACTLY idUser/nickName/idRole', async () => {
    const fnLoginPinResult = {
      id_user: 'u-2',
      nick_name: 'waiter1',
      id_employee: 'e-2',
      employee_full_name: 'Waiter One',
      id_role: 'r-2',
      role_name: 'WAITER',
    };
    mockedQuery.mockResolvedValueOnce([{ result: fnLoginPinResult }]);

    const req = makeReq({ idBranch: '11111111-1111-1111-1111-111111111111', pinCode: '1234' });
    const res = makeRes();
    const next = vi.fn();

    await loginByPin(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledOnce();
    const payloadArg = (res.json as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(payloadArg.data.user).toEqual(fnLoginPinResult);

    const decoded = jwt.verify(payloadArg.data.token, process.env.JWT_SECRET as string) as Record<
      string,
      unknown
    >;
    delete decoded.iat;
    delete decoded.exp;
    expect(decoded).toEqual({ idUser: 'u-2', nickName: 'waiter1', idRole: 'r-2' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 401 when the PIN/branch combination is invalid (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('PIN incorrecto o usuario sin acceso en esta sucursal.'),
    );

    const req = makeReq({ idBranch: '11111111-1111-1111-1111-111111111111', pinCode: '0000' });
    const res = makeRes();
    const next = vi.fn();

    await loginByPin(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(401);
    const bodyArg = (res.json as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(bodyArg).toEqual({
      success: false,
      status: 401,
      data: null,
      message: 'PIN incorrecto o usuario sin acceso en esta sucursal.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 401 when the PIN length is out of the 4-6 digit range (P0001 from fn_login_by_pin)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El PIN debe tener entre 4 y 6 dígitos.'));

    const req = makeReq({ idBranch: '11111111-1111-1111-1111-111111111111', pinCode: '123456789' });
    const res = makeRes();
    const next = vi.fn();

    await loginByPin(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});
