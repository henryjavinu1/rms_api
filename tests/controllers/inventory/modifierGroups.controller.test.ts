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
  createModifier,
  getFilters,
  listModifiers,
  remove,
  removeModifier,
  update,
  updateModifier,
} from '@/controllers/inventory/modifierGroups.controller';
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

describe('modifierGroups.controller getFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_modifier_groups_filters rows', async () => {
    const rows = [
      {
        id_modifier_group: 'mg-1',
        name: 'Tamaño',
        selection_type: 'UNICA',
        is_required: true,
        max_selections: null,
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

describe('modifierGroups.controller create', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created modifier group id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'mg-1' }]);

    const req = makeReq({ body: { name: 'Tamaño', selectionType: 'UNICA' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'mg-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when selection_type is invalid (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('selection_type inválido. Valores permitidos: UNICA, MULTIPLE.'),
    );

    const req = makeReq({ body: { name: 'Tamaño', selectionType: 'OTRO' } });
    const res = makeRes();
    const next = vi.fn();

    await create(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('modifierGroups.controller update', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated modifier group id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'mg-1' }]);

    const req = makeReq({ params: { id: 'mg-1' }, body: { name: 'Tamaño grande' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'mg-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the modifier group does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El grupo de modificadores no existe.'));

    const req = makeReq({ params: { id: 'missing' }, body: { name: 'X' } });
    const res = makeRes();
    const next = vi.fn();

    await update(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('modifierGroups.controller remove', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([
      { result: 'Grupo de modificadores eliminado correctamente.' },
    ]);

    const req = makeReq({ params: { id: 'mg-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Grupo de modificadores eliminado correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the modifier group does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El grupo de modificadores no existe.'));

    const req = makeReq({ params: { id: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('modifierGroups.controller listModifiers', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_modifiers_by_group rows', async () => {
    const rows = [
      {
        id_modifier: 'm-1',
        name: 'Grande',
        extra_price: 2.5,
        id_ingredient: null,
        ingredient_name: null,
        quantity: null,
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { idGroup: 'mg-1' } });
    const res = makeRes();
    const next = vi.fn();

    await listModifiers(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('modifierGroups.controller createModifier', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the created modifier id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'm-1' }]);

    const req = makeReq({ params: { idGroup: 'mg-1' }, body: { name: 'Grande' } });
    const res = makeRes();
    const next = vi.fn();

    await createModifier(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'm-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the modifier group does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El grupo de modificadores no existe.'));

    const req = makeReq({ params: { idGroup: 'missing' }, body: { name: 'Grande' } });
    const res = makeRes();
    const next = vi.fn();

    await createModifier(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('modifierGroups.controller updateModifier', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated modifier id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'm-1' }]);

    const req = makeReq({ params: { idModifier: 'm-1' }, body: { name: 'Grande XL' } });
    const res = makeRes();
    const next = vi.fn();

    await updateModifier(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: 'm-1' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the modifier does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El modificador no existe.'));

    const req = makeReq({ params: { idModifier: 'missing' }, body: { name: 'X' } });
    const res = makeRes();
    const next = vi.fn();

    await updateModifier(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('modifierGroups.controller removeModifier', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the confirmation text', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Modificador eliminado correctamente.' }]);

    const req = makeReq({ params: { idModifier: 'm-1' } });
    const res = makeRes();
    const next = vi.fn();

    await removeModifier(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Modificador eliminado correctamente.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the modifier does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El modificador no existe.'));

    const req = makeReq({ params: { idModifier: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await removeModifier(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
