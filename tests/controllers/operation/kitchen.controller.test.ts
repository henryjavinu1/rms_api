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
  getMonitor,
  getTicketsByStation,
  recoverItem,
  updateItemStatus,
} from '@/controllers/operation/kitchen.controller';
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

const ID_STATION = '11111111-1111-4111-a111-111111111111';
const ID_ORDER_ITEM = '77777777-7777-4777-a777-777777777777';
const ID_BRANCH = '99999999-9999-4999-a999-999999999999';

describe('kitchen.controller getTicketsByStation', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_kitchen_tickets_by_station rows', async () => {
    const rows = [{ id_order_item: ID_ORDER_ITEM, kitchen_status: 'ENVIADO' }];
    mockedQuery.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { idStation: ID_STATION }, query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getTicketsByStation(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idStation: ID_STATION }, query: {} });
    const res = makeRes();
    const next = vi.fn();

    await getTicketsByStation(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('kitchen.controller updateItemStatus', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the updated item id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const req = makeReq({
      params: { idItem: ID_ORDER_ITEM },
      body: { newStatus: 'PREPARANDO' },
    });
    const res = makeRes();
    const next = vi.fn();

    await updateItemStatus(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_order_item: ID_ORDER_ITEM },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 on P0001 (invalid forward transition)', async () => {
    const pgError = makePgError('Solo un ítem ENVIADO puede pasar a PREPARANDO.');
    mockedQuery.mockRejectedValueOnce(pgError);

    const req = makeReq({
      params: { idItem: ID_ORDER_ITEM },
      body: { newStatus: 'PREPARANDO' },
    });
    const res = makeRes();
    const next = vi.fn();

    await updateItemStatus(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      status: 400,
      data: null,
      message: 'Solo un ítem ENVIADO puede pasar a PREPARANDO.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({
      params: { idItem: ID_ORDER_ITEM },
      body: { newStatus: 'LISTO' },
    });
    const res = makeRes();
    const next = vi.fn();

    await updateItemStatus(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('kitchen.controller recoverItem', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the recovered item id', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const req = makeReq({ params: { idItem: ID_ORDER_ITEM } });
    const res = makeRes();
    const next = vi.fn();

    await recoverItem(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_order_item: ID_ORDER_ITEM },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 on P0001 (item not in LISTO)', async () => {
    const pgError = makePgError('Solo se puede recuperar un ítem en estado LISTO.');
    mockedQuery.mockRejectedValueOnce(pgError);

    const req = makeReq({ params: { idItem: ID_ORDER_ITEM } });
    const res = makeRes();
    const next = vi.fn();

    await recoverItem(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      status: 400,
      data: null,
      message: 'Solo se puede recuperar un ítem en estado LISTO.',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idItem: ID_ORDER_ITEM } });
    const res = makeRes();
    const next = vi.fn();

    await recoverItem(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('kitchen.controller getMonitor', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_kitchen_monitor counters', async () => {
    const row = { pending_count: '2', preparing_count: '1', ready_count: '0', late_count: '0' };
    mockedQuery.mockResolvedValueOnce([row]);

    const req = makeReq({ params: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await getMonitor(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: row });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedQuery.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idBranch: ID_BRANCH } });
    const res = makeRes();
    const next = vi.fn();

    await getMonitor(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});
