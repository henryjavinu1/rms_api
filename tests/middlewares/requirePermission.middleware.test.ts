import { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { requirePermission } from '@/middlewares/requirePermission.middleware';

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe('requirePermission middleware', () => {
  it('calls next() when req.auth.permissions includes the required code', () => {
    const req = {
      auth: { idUser: 'u-1', nickName: 'henry', idRole: 'r-1', permissions: ['inventory.read'] },
    } as Request;
    const res = makeRes();
    const next = vi.fn();

    requirePermission('inventory.read')(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('returns 403 when req.auth.permissions does not include the required code', () => {
    const req = {
      auth: { idUser: 'u-1', nickName: 'henry', idRole: 'r-1', permissions: ['sales.read'] },
    } as Request;
    const res = makeRes();
    const next = vi.fn();

    requirePermission('inventory.read')(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 403 when req.auth is undefined (middleware mounted without validarJwt running first)', () => {
    const req = {} as Request;
    const res = makeRes();
    const next = vi.fn();

    requirePermission('inventory.read')(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
