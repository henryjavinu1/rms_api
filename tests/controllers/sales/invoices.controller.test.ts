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
  createFiscalNote,
  getById,
  list,
  voidFiscalNote,
  voidInvoice,
} from '@/controllers/sales/invoices.controller';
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

const ID_INVOICE = '88888888-8888-4888-a888-888888888888';
const ID_NOTE = '99999999-9999-4999-a999-999999999999';

describe('invoices.controller getById', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the full invoice json', async () => {
    const invoiceFull = { id_fiscal_invoice: ID_INVOICE, invoice_number: '000-001-01-00000001' };
    mockedQuery.mockResolvedValueOnce([{ result: invoiceFull }]);

    const req = makeReq({ params: { id: ID_INVOICE } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT sales.fn_get_invoice_by_id_full($1) AS result',
      [ID_INVOICE],
    );
    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: invoiceFull });
  });

  it('responds 400 when the invoice does not exist (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La factura seleccionada no existe.'));

    const req = makeReq({ params: { id: ID_INVOICE } });
    const res = makeRes();
    const next = vi.fn();

    await getById(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('invoices.controller list', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with the fn_get_invoices_filters rows', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    const req = makeReq({ query: { status: 'EMITIDA' } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: [] });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('invoices.controller voidInvoice', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200, taking idVoidedBy from req.auth.idUser (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Factura anulada correctamente.' }]);

    const req = makeReq({ params: { id: ID_INVOICE }, body: { reason: 'Error en el monto' } });
    const res = makeRes();
    const next = vi.fn();

    await voidInvoice(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith('SELECT sales.ps_void_invoice($1, $2, $3) AS result', [
      ID_INVOICE,
      'Error en el monto',
      'u-1',
    ]);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Factura anulada correctamente.',
    });
  });

  it('responds 400 when the invoice does not exist or is already voided (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La factura no existe o ya está anulada.'));

    const req = makeReq({ params: { id: ID_INVOICE }, body: { reason: 'Error en el monto' } });
    const res = makeRes();
    const next = vi.fn();

    await voidInvoice(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('invoices.controller createFiscalNote', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200, taking idUser from req.auth.idUser (not the body)', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_fiscal_note: ID_NOTE, o_note_number: '000-001-02-00000001' },
    ]);

    const req = makeReq({
      params: { id: ID_INVOICE },
      body: { noteType: 'NOTA_CREDITO', amount: 50, reason: 'Devolución parcial' },
    });
    const res = makeRes();
    const next = vi.fn();

    await createFiscalNote(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM sales.ps_create_fiscal_note($1, $2, $3, $4, $5)',
      [ID_INVOICE, 'NOTA_CREDITO', 50, 'Devolución parcial', 'u-1'],
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_fiscal_note: ID_NOTE, o_note_number: '000-001-02-00000001' },
    });
  });

  it('responds 400 when the credit-note amount exceeds the invoice total (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(
      makePgError('El monto de la nota de crédito no puede exceder el total de la factura.'),
    );

    const req = makeReq({
      params: { id: ID_INVOICE },
      body: { noteType: 'NOTA_CREDITO', amount: 999999, reason: 'Devolución parcial' },
    });
    const res = makeRes();
    const next = vi.fn();

    await createFiscalNote(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('invoices.controller voidFiscalNote', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('responds 200 with no actor param forwarded (ps_void_fiscal_note has none)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Nota anulada correctamente.' }]);

    const req = makeReq({ params: { idNote: ID_NOTE }, body: { reason: 'Emitida por error' } });
    const res = makeRes();
    const next = vi.fn();

    await voidFiscalNote(req, res, next as NextFunction);

    expect(mockedQuery).toHaveBeenCalledWith('SELECT sales.ps_void_fiscal_note($1, $2) AS result', [
      ID_NOTE,
      'Emitida por error',
    ]);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: 'Nota anulada correctamente.',
    });
  });

  it('responds 400 when the fiscal note does not exist or is already voided (P0001)', async () => {
    mockedQuery.mockRejectedValueOnce(makePgError('La nota no existe o ya está anulada.'));

    const req = makeReq({ params: { idNote: ID_NOTE }, body: { reason: 'Emitida por error' } });
    const res = makeRes();
    const next = vi.fn();

    await voidFiscalNote(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
