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
  createPurchaseReceipt,
  getPurchaseReceiptByIdFull,
  getPurchaseReceiptsByOrder,
} from '@/services/inventory/purchaseReceipts.service';

const mockedQuery = vi.mocked(query);

const ID_PRODUCT_1 = '11111111-1111-4111-a111-111111111111';
const ID_PRODUCT_2 = '22222222-2222-4222-a222-222222222222';
const ID_LOCATION = '33333333-3333-4333-a333-333333333333';

describe('purchaseReceipts.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getPurchaseReceiptByIdFull calls fn_get_purchase_receipt_by_id_full and reads rows[0].result (json)', async () => {
    const full = {
      id_purchase_receipt: 'pr-1',
      receipt_number: 'REC-001',
      id_purchase_order: 'po-1',
      receipt_date: '2026-01-10',
      supplier_invoice: 'FAC-100',
      status: 'POSTED',
      details: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: full }]);

    const result = await getPurchaseReceiptByIdFull('pr-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.fn_get_purchase_receipt_by_id_full($1) AS result',
      ['pr-1'],
    );
    expect(result).toEqual(full);
  });

  it('getPurchaseReceiptsByOrder forwards idPurchaseOrder to fn_get_purchase_receipts_by_order', async () => {
    const rows = [
      {
        id_purchase_receipt: 'pr-1',
        receipt_number: 'REC-001',
        receipt_date: '2026-01-10',
        supplier_invoice: null,
        status: 'POSTED',
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getPurchaseReceiptsByOrder('po-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_purchase_receipts_by_order($1)',
      ['po-1'],
    );
    expect(result).toEqual(rows);
  });

  it('createPurchaseReceipt validates + serializes details and forwards idUser (not from the dto)', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_purchase_receipt: 'pr-1', o_receipt_number: 'REC-001' },
    ]);

    const result = await createPurchaseReceipt(
      'po-1',
      {
        receiptDate: '2026-01-10',
        details: [
          { idProduct: ID_PRODUCT_1, quantityReceived: 10, unitCost: 5 },
          {
            idProduct: ID_PRODUCT_2,
            quantityReceived: 2,
            unitCost: 20,
            price: 25,
            wholesalePrice: 22,
            idInternalLocation: ID_LOCATION,
            batchCode: 'LOTE-001',
            expirationDate: '2026-06-01',
          },
        ],
        supplierInvoice: 'FAC-100',
        observations: 'Recepción completa',
      },
      'u-1',
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_create_purchase_receipt($1, $2, $3, $4, $5, $6)',
      [
        'po-1',
        '2026-01-10',
        'u-1',
        JSON.stringify([
          {
            id_product: ID_PRODUCT_1,
            quantity_received: 10,
            unit_cost: 5,
            price: null,
            wholesale_price: null,
            id_internal_location: null,
            batch_code: null,
            expiration_date: null,
          },
          {
            id_product: ID_PRODUCT_2,
            quantity_received: 2,
            unit_cost: 20,
            price: 25,
            wholesale_price: 22,
            id_internal_location: ID_LOCATION,
            batch_code: 'LOTE-001',
            expiration_date: '2026-06-01',
          },
        ]),
        'FAC-100',
        'Recepción completa',
      ],
    );
    expect(result).toEqual({ o_id_purchase_receipt: 'pr-1', o_receipt_number: 'REC-001' });
  });

  it('createPurchaseReceipt throws a P0001-coded error (not reaching Postgres) when details is empty', async () => {
    await expect(
      createPurchaseReceipt('po-1', { receiptDate: '2026-01-10', details: [] }, 'u-1'),
    ).rejects.toMatchObject({ code: 'P0001' });

    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('createPurchaseReceipt throws a P0001-coded error when a detail item has an invalid idProduct', async () => {
    await expect(
      createPurchaseReceipt(
        'po-1',
        {
          receiptDate: '2026-01-10',
          details: [{ idProduct: 'not-a-uuid', quantityReceived: 1, unitCost: 5 }],
        },
        'u-1',
      ),
    ).rejects.toMatchObject({ code: 'P0001' });

    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
