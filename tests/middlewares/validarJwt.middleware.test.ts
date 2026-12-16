import { Request, Response } from 'express';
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

import { query } from '@/helpers/db.helper';
import { validarJwt } from '@/middlewares/validar_jwt.middleware';

const mockedQuery = vi.mocked(query);

function makeReq(overrides: Partial<Request> = {}): Request {
  return {
    originalUrl: '/api/v1/some-protected-route',
    headers: {},
    ...overrides,
  } as Request;
}

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe('validarJwt middleware', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('allows a PUBLIC_PATHS request through without checking the Authorization header', async () => {
    const req = makeReq({ originalUrl: '/api/v1/health', headers: {} });
    const res = makeRes();
    const next = vi.fn();

    await validarJwt(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(mockedQuery).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('returns 401 when the Authorization header is missing', async () => {
    const req = makeReq();
    const res = makeRes();
    const next = vi.fn();

    await validarJwt(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('returns 401 when the token signature is invalid', async () => {
    const req = makeReq({ headers: { authorization: 'Bearer not-a-real-token' } });
    const res = makeRes();
    const next = vi.fn();

    await validarJwt(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('returns 401 when the DB reports the user is no longer valid (revoked session)', async () => {
    const token = jwt.sign(
      { idUser: 'u-1', nickName: 'henry', idRole: 'r-1' },
      process.env.JWT_SECRET as string,
    );
    const req = makeReq({ headers: { authorization: `Bearer ${token}` } });
    const res = makeRes();
    const next = vi.fn();

    mockedQuery.mockResolvedValueOnce([{ o_is_valid: false, o_permissions: [] }]);

    await validarJwt(req, res, next);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM security.fn_get_user_auth_status(p_id_user => $1)',
      ['u-1'],
    );
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('populates req.auth from the JWT payload (identity) plus the DB (permissions) and calls next() on success', async () => {
    const token = jwt.sign(
      { idUser: 'u-1', nickName: 'henry', idRole: 'r-1' },
      process.env.JWT_SECRET as string,
    );
    const req = makeReq({ headers: { authorization: `Bearer ${token}` } });
    const res = makeRes();
    const next = vi.fn();

    mockedQuery.mockResolvedValueOnce([
      { o_is_valid: true, o_permissions: ['inventory.read'] },
    ]);

    await validarJwt(req, res, next);

    expect(req.auth).toEqual({
      idUser: 'u-1',
      nickName: 'henry',
      idRole: 'r-1',
      permissions: ['inventory.read'],
    });
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });
});
