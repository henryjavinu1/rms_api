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
  changePurchaseOrderStatus,
  createPurchaseOrder,
  getPurchaseOrderByIdFull,
  getPurchaseOrdersFilters,
} from '@/services/inventory/purchaseOrders.service';

const mockedQuery = vi.mocked(query);

const ID_PRODUCT_1 = '11111111-1111-4111-a111-111111111111';
const ID_PRODUCT_2 = '22222222-2222-4222-a222-222222222222';

describe('purchaseOrders.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getPurchaseOrderByIdFull calls fn_get_purchase_order_by_id_full and reads rows[0].result (json)', async () => {
    const full = {
      id_purchase_order: 'po-1',
      purchase_order_number: 'OC-001',
      id_supplier: 's-1',
      supplier_name: 'Proveedor SA',
      id_warehouse: 'w-1',
      order_date: '2026-01-01',
      expected_date: '2026-01-05',
      subtotal: 100,
      tax_amount: 18,
      discount_amount: 0,
      total_amount: 118,
      status: 'PENDIENTE',
      observations: null,
      details: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: full }]);

    const result = await getPurchaseOrderByIdFull('po-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.fn_get_purchase_order_by_id_full($1) AS result',
      ['po-1'],
    );
    expect(result).toEqual(full);
  });

  it('getPurchaseOrdersFilters forwards coerced filters to fn_get_purchase_orders_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getPurchaseOrdersFilters({
      idSupplier: 's-1',
      status: 'pendiente',
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_purchase_orders_filters($1, $2, $3, $4, $5, $6)',
      ['s-1', 'pendiente', '2026-01-01', '2026-01-31', 10, 2],
    );
  });

  it('getPurchaseOrdersFilters defaults every optional filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getPurchaseOrdersFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_purchase_orders_filters($1, $2, $3, $4, $5, $6)',
      [null, null, null, null, null, null],
    );
  });

  it('createPurchaseOrder validates + serializes details', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_purchase_order: 'po-1', o_purchase_order_number: 'OC-001' },
    ]);

    const result = await createPurchaseOrder({
      idSupplier: 's-1',
      idWarehouse: 'w-1',
      orderDate: '2026-01-01',
      expectedDate: '2026-01-05',
      details: [
        { idProduct: ID_PRODUCT_1, quantityOrdered: 10, unitCost: 5 },
        {
          idProduct: ID_PRODUCT_2,
          quantityOrdered: 2,
          unitCost: 20,
          discountAmount: 1,
          taxAmount: 3.6,
        },
      ],
      observations: 'Pedido urgente',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_create_purchase_order($1, $2, $3, $4, $5, $6)',
      [
        's-1',
        'w-1',
        '2026-01-01',
        '2026-01-05',
        JSON.stringify([
          {
            id_product: ID_PRODUCT_1,
            quantity_ordered: 10,
            unit_cost: 5,
            discount_amount: null,
            tax_amount: null,
          },
          {
            id_product: ID_PRODUCT_2,
            quantity_ordered: 2,
            unit_cost: 20,
            discount_amount: 1,
            tax_amount: 3.6,
          },
        ]),
        'Pedido urgente',
      ],
    );
    expect(result).toEqual({ o_id_purchase_order: 'po-1', o_purchase_order_number: 'OC-001' });
  });

  it('createPurchaseOrder throws a P0001-coded error (not reaching Postgres) when details is empty', async () => {
    await expect(
      createPurchaseOrder({
        idSupplier: 's-1',
        idWarehouse: 'w-1',
        orderDate: '2026-01-01',
        expectedDate: '2026-01-05',
        details: [],
      }),
    ).rejects.toMatchObject({ code: 'P0001' });

    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('createPurchaseOrder throws a P0001-coded error when a detail item has an invalid idProduct', async () => {
    await expect(
      createPurchaseOrder({
        idSupplier: 's-1',
        idWarehouse: 'w-1',
        orderDate: '2026-01-01',
        expectedDate: '2026-01-05',
        details: [{ idProduct: 'not-a-uuid', quantityOrdered: 1, unitCost: 5 }],
      }),
    ).rejects.toMatchObject({ code: 'P0001' });

    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('changePurchaseOrderStatus forwards idPurchaseOrder/newStatus/statusReason and reads rows[0]', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_purchase_order: 'po-1', o_status: 'CANCELADA' }]);

    const result = await changePurchaseOrderStatus('po-1', {
      newStatus: 'CANCELADA',
      statusReason: 'Proveedor incumplió',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_change_purchase_order_status($1, $2, $3)',
      ['po-1', 'CANCELADA', 'Proveedor incumplió'],
    );
    expect(result).toEqual({ o_id_purchase_order: 'po-1', o_status: 'CANCELADA' });
  });

  it('changePurchaseOrderStatus defaults statusReason to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_purchase_order: 'po-1', o_status: 'RECIBIDA' }]);

    await changePurchaseOrderStatus('po-1', { newStatus: 'RECIBIDA' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_change_purchase_order_status($1, $2, $3)',
      ['po-1', 'RECIBIDA', null],
    );
  });
});
