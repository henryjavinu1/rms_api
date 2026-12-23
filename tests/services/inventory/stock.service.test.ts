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
  createManualMovement,
  getKardexFilters,
  getKardexTotals,
  getProductStockDetail,
  getStockSummaryCounters,
  postStockMovement,
  voidManualMovement,
} from '@/services/inventory/stock.service';

const mockedQuery = vi.mocked(query);

describe('stock.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getProductStockDetail calls fn_get_product_stock_detail and reads rows[0].result (json)', async () => {
    const detail = {
      id_product: 'p-1',
      name: 'Papa',
      total_quantity: 10,
      minimum_stock: 5,
      indicator: 'VERDE',
      by_location: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: detail }]);

    const result = await getProductStockDetail('p-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.fn_get_product_stock_detail($1) AS result',
      ['p-1'],
    );
    expect(result).toEqual(detail);
  });

  it('getStockSummaryCounters forwards idWarehouse to fn_get_stock_summary_counters', async () => {
    mockedQuery.mockResolvedValueOnce([
      { total_products: '10', low_stock_count: '2', out_of_stock_count: '1' },
    ]);

    const result = await getStockSummaryCounters('w-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_stock_summary_counters($1)',
      ['w-1'],
    );
    expect(result).toEqual({ total_products: '10', low_stock_count: '2', out_of_stock_count: '1' });
  });

  it('getStockSummaryCounters defaults idWarehouse to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([
      { total_products: '0', low_stock_count: '0', out_of_stock_count: '0' },
    ]);

    await getStockSummaryCounters(undefined);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_stock_summary_counters($1)',
      [null],
    );
  });

  it('getKardexFilters forwards coerced filters to fn_get_kardex_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getKardexFilters('p-1', {
      idWarehouse: 'w-1',
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_kardex_filters($1, $2, $3, $4, $5, $6)',
      ['p-1', 'w-1', '2026-01-01', '2026-01-31', 10, 2],
    );
  });

  it('getKardexFilters defaults every optional filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getKardexFilters('p-1', {});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_kardex_filters($1, $2, $3, $4, $5, $6)',
      ['p-1', null, null, null, null, null],
    );
  });

  it('getKardexTotals forwards idProduct + filters to fn_get_kardex_totals and reads rows[0]', async () => {
    mockedQuery.mockResolvedValueOnce([{ total_in: 100, total_out: 40, ending_stock: 60 }]);

    const result = await getKardexTotals('p-1', { dateFrom: '2026-01-01', idWarehouse: 'w-1' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_kardex_totals($1, $2, $3, $4)',
      ['p-1', '2026-01-01', null, 'w-1'],
    );
    expect(result).toEqual({ total_in: 100, total_out: 40, ending_stock: 60 });
  });

  it('postStockMovement forwards idUser (not from the dto) and reads rows[0]', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_inventory_movement: 'm-1', o_resulting_stock: 15, o_is_negative: false },
    ]);

    const result = await postStockMovement(
      { idProduct: 'p-1', idWarehouse: 'w-1', quantity: 5, direction: 'IN', type: 'COMPRA' },
      'u-1',
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_post_stock_movement($1, $2, $3, $4, $5, $6, $7, $8, $9)',
      ['p-1', 'w-1', 5, 'IN', 'COMPRA', 'u-1', null, null, null],
    );
    expect(result).toEqual({
      o_id_inventory_movement: 'm-1',
      o_resulting_stock: 15,
      o_is_negative: false,
    });
  });

  it('postStockMovement forwards optional referencesInv/unitCost/movementMotive when provided', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_inventory_movement: 'm-2', o_resulting_stock: 10, o_is_negative: false },
    ]);

    await postStockMovement(
      {
        idProduct: 'p-1',
        idWarehouse: 'w-1',
        quantity: 5,
        direction: 'OUT',
        type: 'VENTA',
        referencesInv: 'FAC-001',
        unitCost: 2.5,
        movementMotive: 'Venta directa',
      },
      'u-1',
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_post_stock_movement($1, $2, $3, $4, $5, $6, $7, $8, $9)',
      ['p-1', 'w-1', 5, 'OUT', 'VENTA', 'u-1', 'FAC-001', 2.5, 'Venta directa'],
    );
  });

  const ID_PRODUCT_1 = '11111111-1111-4111-a111-111111111111';
  const ID_PRODUCT_2 = '22222222-2222-4222-a222-222222222222';

  it('createManualMovement validates + serializes details and forwards idUser (not from the dto)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_document_number: 'MOV-001', o_lines_count: 2 }]);

    const result = await createManualMovement(
      {
        direction: 'OUT',
        type: 'MERMA',
        idWarehouse: 'w-1',
        details: [
          { idProduct: ID_PRODUCT_1, quantity: 3 },
          { idProduct: ID_PRODUCT_2, quantity: 1, unitCost: 4.2 },
        ],
        observations: 'Producto vencido',
      },
      'u-1',
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_create_manual_movement($1, $2, $3, $4, $5, $6)',
      [
        'OUT',
        'MERMA',
        'w-1',
        'u-1',
        JSON.stringify([
          { id_product: ID_PRODUCT_1, quantity: 3, unit_cost: null },
          { id_product: ID_PRODUCT_2, quantity: 1, unit_cost: 4.2 },
        ]),
        'Producto vencido',
      ],
    );
    expect(result).toEqual({ o_document_number: 'MOV-001', o_lines_count: 2 });
  });

  it('createManualMovement throws a P0001-coded error (not reaching Postgres) when details is empty', async () => {
    await expect(
      createManualMovement(
        { direction: 'IN', type: 'AJUSTE', idWarehouse: 'w-1', details: [] },
        'u-1',
      ),
    ).rejects.toMatchObject({ code: 'P0001' });

    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('createManualMovement throws a P0001-coded error when a detail item has an invalid idProduct', async () => {
    await expect(
      createManualMovement(
        {
          direction: 'IN',
          type: 'AJUSTE',
          idWarehouse: 'w-1',
          details: [{ idProduct: 'not-a-uuid', quantity: 1 }],
        },
        'u-1',
      ),
    ).rejects.toMatchObject({ code: 'P0001' });

    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('voidManualMovement forwards idInventoryMovement/reason/idUser and reads rows[0]', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_inventory_movement: 'm-1', o_status: 'VOIDED' }]);

    const result = await voidManualMovement('m-1', 'Error de digitación', 'u-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_void_manual_movement($1, $2, $3)',
      ['m-1', 'Error de digitación', 'u-1'],
    );
    expect(result).toEqual({ o_id_inventory_movement: 'm-1', o_status: 'VOIDED' });
  });
});
