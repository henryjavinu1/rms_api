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
  closePhysicalTake,
  createPhysicalTake,
  getPhysicalTakeProducts,
  registerCount,
} from '@/controllers/inventory/physicalTake.controller';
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
  auth?: { idUser: string };
}): Request {
  return {
    params: opts.params ?? {},
    body: opts.body,
    query: opts.query,
    auth: opts.auth ?? { idUser: 'u-1', nickName: 'henry', idRole: 'r-1', permissions: [] },
  } as unknown as Request;
}

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

const ID_PHYSICAL_TAKE = '11111111-1111-4111-a111-111111111111';
const ID_BRANCH = '22222222-2222-4222-a222-222222222222';
const ID_WAREHOUSE = '33333333-3333-4333-a333-333333333333';
const ID_PRODUCT = '44444444-4444-4444-a444-444444444444';

describe('physicalTake.controller createPhysicalTake', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 and sources idUser from req.auth (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([{ id: ID_PHYSICAL_TAKE }]);

    const req = makeReq({
      body: {
        idBranch: ID_BRANCH,
        idWarehouse: ID_WAREHOUSE,
        name: 'Toma enero',
        startDate: '2026-01-01',
      },
      auth: { idUser: 'u-auth' },
    });
    const res = makeRes();
    const next = vi.fn();

    await createPhysicalTake(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_physical_take($1, $2, $3, $4, $5, $6, $7) AS id',
      [ID_BRANCH, ID_WAREHOUSE, 'Toma enero', '2026-01-01', 'u-auth', null, null],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { idPhysicalTake: ID_PHYSICAL_TAKE },
    });
  });

  it('responds 400 when the warehouse does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('El almacén no existe.'));

    const req = makeReq({
      body: {
        idBranch: ID_BRANCH,
        idWarehouse: 'missing',
        name: 'Toma enero',
        startDate: '2026-01-01',
      },
    });
    const res = makeRes();
    const next = vi.fn();

    await createPhysicalTake(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('physicalTake.controller getPhysicalTakeProducts', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_physical_take_products rows', async () => {
    const rows = [
      {
        id_product: ID_PRODUCT,
        product_code: 'P001',
        product_name: 'Papa',
        unit_abbr: 'kg',
        system_quantity: 10,
        counted_quantity: null,
        has_count: false,
        difference: null,
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { id: ID_PHYSICAL_TAKE } });
    const res = makeRes();
    const next = vi.fn();

    await getPhysicalTakeProducts(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { id: ID_PHYSICAL_TAKE } });
    const res = makeRes();
    const next = vi.fn();

    await getPhysicalTakeProducts(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('physicalTake.controller registerCount', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 and sources idUser from req.auth (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_registered_count: 1 }]);

    const req = makeReq({
      params: { id: ID_PHYSICAL_TAKE },
      body: { details: [{ idProduct: ID_PRODUCT, countedQuantity: 5 }] },
      auth: { idUser: 'u-auth' },
    });
    const res = makeRes();
    const next = vi.fn();

    await registerCount(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_register_physical_count($1, $2, $3)',
      [
        ID_PHYSICAL_TAKE,
        'u-auth',
        JSON.stringify([
          { id_product: ID_PRODUCT, id_location: null, counted_quantity: 5, observations: null },
        ]),
      ],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_registered_count: 1 },
    });
  });

  it('responds 400 when details is empty (client-side P0001, never reaches Postgres)', async () => {
    const req = makeReq({
      params: { id: ID_PHYSICAL_TAKE },
      body: { details: [] },
    });
    const res = makeRes();
    const next = vi.fn();

    await registerCount(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('responds 400 when the physical take does not exist or is already closed (P0001 from Postgres)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('La toma física no existe o ya está cerrada.'),
    );

    const req = makeReq({
      params: { id: 'missing' },
      body: { details: [{ idProduct: ID_PRODUCT, countedQuantity: 5 }] },
    });
    const res = makeRes();
    const next = vi.fn();

    await registerCount(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });
});

describe('physicalTake.controller closePhysicalTake', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 and sources idUser from req.auth (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_physical_take: ID_PHYSICAL_TAKE, o_status: 'CLOSED', o_adjustments_posted: 2 },
    ]);

    const req = makeReq({
      params: { id: ID_PHYSICAL_TAKE },
      body: { closingObservations: 'Cierre sin novedades' },
      auth: { idUser: 'u-auth' },
    });
    const res = makeRes();
    const next = vi.fn();

    await closePhysicalTake(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_close_physical_take($1, $2, $3)',
      [ID_PHYSICAL_TAKE, 'u-auth', 'Cierre sin novedades'],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_physical_take: ID_PHYSICAL_TAKE, o_status: 'CLOSED', o_adjustments_posted: 2 },
    });
  });

  it('responds 400 when the physical take does not exist or is already closed (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('La toma física no existe o ya está cerrada.'),
    );

    const req = makeReq({
      params: { id: 'missing' },
      body: {},
    });
    const res = makeRes();
    const next = vi.fn();

    await closePhysicalTake(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
