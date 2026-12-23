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
import {
  createFiscalNote,
  getInvoiceByIdFull,
  getInvoicesFilters,
  voidFiscalNote,
  voidInvoice,
} from '@/services/sales/invoices.service';

const mockedQuery = vi.mocked(query);

const ID_INVOICE = '88888888-8888-4888-a888-888888888888';
const ID_USER = '22222222-2222-4222-a222-222222222222';
const ID_NOTE = '99999999-9999-4999-a999-999999999999';
const ID_BRANCH = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';

describe('invoices.service getInvoiceByIdFull', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('reads rows[0].result (json object)', async () => {
    const invoiceFull = {
      id_fiscal_invoice: ID_INVOICE,
      invoice_number: '000-001-01-00000001',
      issuer_legal_name: 'Restaurante S.A.',
      issuer_rtn: '08011999123456',
      customer_name: 'Juan Pérez',
      customer_rtn: null,
      sub_total: 100,
      total_discount: 0,
      total_tax: 15,
      total: 115,
      status: 'EMITIDA',
      issued_at: '2026-12-22T12:00:00Z',
      voided_at: null,
      void_reason: null,
      tax_breakdown: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: invoiceFull }]);

    const result = await getInvoiceByIdFull(ID_INVOICE);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT sales.fn_get_invoice_by_id_full($1) AS result',
      [ID_INVOICE],
    );
    expect(result).toEqual(invoiceFull);
  });
});

describe('invoices.service getInvoicesFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('forwards every filter + coerces limit/page to int', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getInvoicesFilters({
      idBranch: ID_BRANCH,
      status: 'EMITIDA',
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM sales.fn_get_invoices_filters($1, $2, $3, $4, $5, $6)',
      [ID_BRANCH, 'EMITIDA', '2026-01-01', '2026-01-31', 10, 2],
    );
  });

  it('defaults every filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getInvoicesFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM sales.fn_get_invoices_filters($1, $2, $3, $4, $5, $6)',
      [null, null, null, null, null, null],
    );
  });
});

describe('invoices.service voidInvoice', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('forwards idFiscalInvoice, reason and idVoidedBy, reads rows[0].result', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Factura anulada correctamente.' }]);

    const result = await voidInvoice(ID_INVOICE, 'Error en el monto', ID_USER);

    expect(mockedQuery).toHaveBeenCalledWith('SELECT sales.ps_void_invoice($1, $2, $3) AS result', [
      ID_INVOICE,
      'Error en el monto',
      ID_USER,
    ]);
    expect(result).toBe('Factura anulada correctamente.');
  });
});

describe('invoices.service createFiscalNote', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('forwards idFiscalInvoice, dto fields and idUser, reads rows[0]', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_fiscal_note: ID_NOTE, o_note_number: '000-001-02-00000001' },
    ]);

    const result = await createFiscalNote(
      ID_INVOICE,
      { noteType: 'NOTA_CREDITO', amount: 50, reason: 'Devolución parcial' },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM sales.ps_create_fiscal_note($1, $2, $3, $4, $5)',
      [ID_INVOICE, 'NOTA_CREDITO', 50, 'Devolución parcial', ID_USER],
    );
    expect(result.o_id_fiscal_note).toBe(ID_NOTE);
  });
});

describe('invoices.service voidFiscalNote', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('forwards idFiscalNote and reason (no actor param), reads rows[0].result', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Nota anulada correctamente.' }]);

    const result = await voidFiscalNote(ID_NOTE, 'Emitida por error');

    expect(mockedQuery).toHaveBeenCalledWith('SELECT sales.ps_void_fiscal_note($1, $2) AS result', [
      ID_NOTE,
      'Emitida por error',
    ]);
    expect(result).toBe('Nota anulada correctamente.');
  });
});
