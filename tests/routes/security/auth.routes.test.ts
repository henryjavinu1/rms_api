import http from 'node:http';
import jwt from 'jsonwebtoken';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// Required env vars must be present before env.config.ts is imported
// (it throws at import time otherwise). No real DB connection is made —
// pg.Pool only connects lazily, and db.helper.query is mocked below.
process.env.DB_HOST = process.env.DB_HOST ?? 'localhost';
process.env.DB_NAME = process.env.DB_NAME ?? 'test_db';
process.env.DB_USER = process.env.DB_USER ?? 'test_user';
process.env.DB_PASSWORD = process.env.DB_PASSWORD ?? 'test_password';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test_secret';
process.env.PORT = process.env.PORT ?? '0';

vi.mock('@/helpers/db.helper', () => ({
  query: vi.fn(),
}));

import { query } from '@/helpers/db.helper';
import { Server } from '@/index';
import { request } from '../../helpers/httpRequest';

const mockedQuery = vi.mocked(query);

describe('Security auth routes — public reachability + validation', () => {
  let server: http.Server;

  beforeAll(() => {
    const instance = new Server();
    server = instance.app.listen(0);
  });

  afterAll(() => {
    server.close();
  });

  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('POST /api/v1/security/auth/login reaches the controller without an Authorization header (success path)', async () => {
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

    const res = await request(
      server,
      'POST',
      '/api/v1/security/auth/login',
      { nickName: 'henry', password: 'secret' },
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: { token: string; user: unknown } };
    expect(body.success).toBe(true);
    expect(body.data.user).toEqual(fnLoginResult);

    const decoded = jwt.verify(body.data.token, process.env.JWT_SECRET as string) as Record<
      string,
      unknown
    >;
    delete decoded.iat;
    delete decoded.exp;
    expect(decoded).toEqual({ idUser: 'u-1', nickName: 'henry', idRole: 'r-1' });
  });

  it('POST /api/v1/security/auth/login returns 400 and never queries the DB when the body is invalid', async () => {
    const res = await request(server, 'POST', '/api/v1/security/auth/login', {
      nickName: '',
    });

    expect(res.status).toBe(400);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('POST /api/v1/security/auth/login returns 401 (not 500) on wrong credentials without leaking Postgres detail', async () => {
    const pgError = new Error('Usuario o contraseña incorrectos.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery.mockRejectedValueOnce(pgError);

    const res = await request(server, 'POST', '/api/v1/security/auth/login', {
      nickName: 'henry',
      password: 'wrong',
    });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      success: false,
      status: 401,
      data: null,
      message: 'Usuario o contraseña incorrectos.',
    });
  });

  it('POST /api/v1/security/auth/login-pin reaches the controller without an Authorization header (success path)', async () => {
    const fnLoginPinResult = {
      id_user: 'u-2',
      nick_name: 'waiter1',
      id_employee: 'e-2',
      employee_full_name: 'Waiter One',
      id_role: 'r-2',
      role_name: 'WAITER',
    };
    mockedQuery.mockResolvedValueOnce([{ result: fnLoginPinResult }]);

    const res = await request(server, 'POST', '/api/v1/security/auth/login-pin', {
      idBranch: 'c3f1a7e4-9b2d-4e5f-8a3c-1234567890ab',
      pinCode: '1234',
    });

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: { token: string; user: unknown } };
    expect(body.success).toBe(true);
    expect(body.data.user).toEqual(fnLoginPinResult);

    const decoded = jwt.verify(body.data.token, process.env.JWT_SECRET as string) as Record<
      string,
      unknown
    >;
    delete decoded.iat;
    delete decoded.exp;
    expect(decoded).toEqual({ idUser: 'u-2', nickName: 'waiter1', idRole: 'r-2' });
  });

  it('POST /api/v1/security/auth/login-pin returns 401 on an invalid idBranch/pinCode combination', async () => {
    const pgError = new Error('PIN incorrecto o usuario sin acceso en esta sucursal.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery.mockRejectedValueOnce(pgError);

    const res = await request(server, 'POST', '/api/v1/security/auth/login-pin', {
      idBranch: 'c3f1a7e4-9b2d-4e5f-8a3c-1234567890ab',
      pinCode: '0000',
    });

    expect(res.status).toBe(401);
  });

  it('POST /api/v1/security/auth/login-pin returns 400 and never queries the DB when idBranch/pinCode are missing', async () => {
    const res = await request(server, 'POST', '/api/v1/security/auth/login-pin', {});

    expect(res.status).toBe(400);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('a trailing querystring on /login still resolves per PUBLIC_PATHS exact-match on originalUrl (documented behavior: query strings break the allowlist, request is treated as protected)', async () => {
    const res = await request(server, 'POST', '/api/v1/security/auth/login?x=1', {
      nickName: 'henry',
      password: 'secret',
    });

    // PUBLIC_PATHS does an exact string match against req.originalUrl
    // (design #568 threat-matrix row 1). A querystring changes
    // originalUrl, so it no longer matches the allowlist entry and
    // validarJwt treats the request as protected -> 401, not reaching
    // the controller/db at all. This test documents that known
    // exact-match limitation rather than asserting public bypass.
    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
