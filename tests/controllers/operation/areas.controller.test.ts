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

import { create, list, remove, update } from '@/controllers/operation/areas.controller';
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

function makeReq(opts: {
  params?: Record<string, string>;
  body?: unknown;
  query?: unknown;
}): Request {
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

const ID_BRANCH = '11111111-1111-4111-a111-111111111111';
const ID_AREA = '22222222-2222-4222-a222-222222222222';

describe('areas.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_areas rows', async () => {
    const rows = [{ id_area: ID_AREA, name: 'Terraza', display_order: 1, is_active: true }];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ query: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ query: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('areas.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_AREA }]);

    const req = makeReq({ body: { idBranch: ID_BRANCH, name: 'Terraza' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_area: ID_AREA },
    });
  });

  it('responds 400 when name is missing (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El nombre del área es obligatorio.'));

    const req = makeReq({ body: { idBranch: ID_BRANCH, name: '' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('areas.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_AREA }]);

    const req = makeReq({ params: { id: ID_AREA }, body: { isActive: false } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_area: ID_AREA },
    });
  });

  it('responds 400 when the area does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El área no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: {} });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('areas.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the deletion message', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Área eliminada correctamente.' }]);

    const req = makeReq({ params: { id: ID_AREA } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Área eliminada correctamente.' },
    });
  });

  it('responds 400 when the area still has tables assigned (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('No se puede eliminar: tiene mesas asignadas.'),
    );

    const req = makeReq({ params: { id: ID_AREA } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
