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
import { getSaleByIdFull, getSalesFilters, registerSale } from '@/services/sales/sales.service';

const mockedQuery = vi.mocked(query);

const ID_ORDER = '11111111-1111-4111-a111-111111111111';
const ID_USER = '22222222-2222-4222-a222-222222222222';
const ID_SESSION = '33333333-3333-4333-a333-333333333333';
const ID_PAYMENT_METHOD = '44444444-4444-4444-a444-444444444444';
const ID_SALE = '55555555-5555-4555-a555-555555555555';
const ID_CUSTOMER = '66666666-6666-4666-a666-666666666666';
const ID_ITEM = '77777777-7777-4777-a777-777777777777';

describe('sales.service registerSale', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('forwards every param, idUser passed in separately (second positional param), serializing payments to jsonb', async () => {
    mockedQuery.mockResolvedValueOnce([
      {
        o_id_sale: ID_SALE,
        o_sales_code: 'V-20261222120000',
        o_change_due: 0,
        o_id_fiscal_invoice: null,
        o_invoice_number: null,
      },
    ]);

    const result = await registerSale(
      {
        idOrder: ID_ORDER,
        idCashRegisterSession: ID_SESSION,
        payments: [{ idPaymentMethod: ID_PAYMENT_METHOD, amount: 100 }],
        documentType: 'TICKET',
        idCustomer: ID_CUSTOMER,
        itemIds: [ID_ITEM],
        discount: 10,
        tipAmount: 5,
        walkinCustomerName: 'Juan Pérez',
      },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM sales.ps_register_sale($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
      [
        ID_ORDER,
        ID_USER,
        ID_SESSION,
        JSON.stringify([
          { id_payment_method: ID_PAYMENT_METHOD, amount: 100, amount_tendered: null, reference: null },
        ]),
        'TICKET',
        ID_CUSTOMER,
        [ID_ITEM],
        10,
        5,
        'Juan Pérez',
      ],
    );
    expect(result.o_id_sale).toBe(ID_SALE);
  });

  it('defaults every optional param to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([
      {
        o_id_sale: ID_SALE,
        o_sales_code: 'V-20261222120000',
        o_change_due: 0,
        o_id_fiscal_invoice: null,
        o_invoice_number: null,
      },
    ]);

    await registerSale(
      {
        idOrder: ID_ORDER,
        idCashRegisterSession: ID_SESSION,
        payments: [{ idPaymentMethod: ID_PAYMENT_METHOD, amount: 100 }],
      },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM sales.ps_register_sale($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
      [
        ID_ORDER,
        ID_USER,
        ID_SESSION,
        JSON.stringify([
          { id_payment_method: ID_PAYMENT_METHOD, amount: 100, amount_tendered: null, reference: null },
        ]),
        null,
        null,
        null,
        null,
        null,
        null,
      ],
    );
  });

  it('rejects when payments is not an array (client-side P0001)', async () => {
    await expect(
      registerSale(
        {
          idOrder: ID_ORDER,
          idCashRegisterSession: ID_SESSION,
          payments: 'not-an-array' as unknown as never,
        },
        ID_USER,
      ),
    ).rejects.toMatchObject({ code: 'P0001' });
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('rejects when payments is an empty array (client-side P0001)', async () => {
    await expect(
      registerSale(
        { idOrder: ID_ORDER, idCashRegisterSession: ID_SESSION, payments: [] },
        ID_USER,
      ),
    ).rejects.toMatchObject({ code: 'P0001' });
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('rejects when a payment element has an invalid idPaymentMethod (client-side P0001)', async () => {
    await expect(
      registerSale(
        {
          idOrder: ID_ORDER,
          idCashRegisterSession: ID_SESSION,
          payments: [{ idPaymentMethod: 'not-a-uuid', amount: 100 }],
        },
        ID_USER,
      ),
    ).rejects.toMatchObject({ code: 'P0001' });
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('rejects when a payment element has a non-numeric amount (client-side P0001)', async () => {
    await expect(
      registerSale(
        {
          idOrder: ID_ORDER,
          idCashRegisterSession: ID_SESSION,
          payments: [{ idPaymentMethod: ID_PAYMENT_METHOD, amount: 'abc' as unknown as number }],
        },
        ID_USER,
      ),
    ).rejects.toMatchObject({ code: 'P0001' });
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});

describe('sales.service getSaleByIdFull', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('reads rows[0].result (json object)', async () => {
    const saleFull = {
      id_sale: ID_SALE,
      sales_code: 'V-20261222120000',
      id_order: ID_ORDER,
      type: 'MESA',
      status: 'PAGADA',
      sub_total: 100,
      discount: 0,
      iva: 15,
      tip_amount: 0,
      total: 115,
      customer_name: 'Consumidor Final',
      created_at: '2026-12-22T12:00:00Z',
      items: [],
      payments: [],
      invoice: null,
    };
    mockedQuery.mockResolvedValueOnce([{ result: saleFull }]);

    const result = await getSaleByIdFull(ID_SALE);

    expect(mockedQuery).toHaveBeenCalledWith('SELECT sales.fn_get_sale_by_id_full($1) AS result', [
      ID_SALE,
    ]);
    expect(result).toEqual(saleFull);
  });
});

describe('sales.service getSalesFilters', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('forwards every filter + coerces limit/page to int', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getSalesFilters({
      idCashRegisterSession: ID_SESSION,
      idCustomer: ID_CUSTOMER,
      status: 'PAGADA',
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM sales.fn_get_sales_filters($1, $2, $3, $4, $5, $6, $7)',
      [ID_SESSION, ID_CUSTOMER, 'PAGADA', '2026-01-01', '2026-01-31', 10, 2],
    );
  });

  it('defaults every filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getSalesFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM sales.fn_get_sales_filters($1, $2, $3, $4, $5, $6, $7)',
      [null, null, null, null, null, null, null],
    );
  });
});
