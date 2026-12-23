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
  addOrderItem,
  createOrder,
  getOrderByIdFull,
  getOrdersFilters,
  nextOrderNumber,
  recalculateOrderTotals,
  removeOrderItem,
  updateOrderItemQuantity,
} from '@/services/operation/orders.service';

const mockedQuery = vi.mocked(query);

const ID_BRANCH = '11111111-1111-4111-a111-111111111111';
const ID_ORDER = '22222222-2222-4222-a222-222222222222';
const ID_TABLE = '33333333-3333-4333-a333-333333333333';
const ID_WAITER = '44444444-4444-4444-a444-444444444444';
const ID_CUSTOMER = '55555555-5555-4555-a555-555555555555';
const ID_PRODUCT = '66666666-6666-4666-a666-666666666666';
const ID_ORDER_ITEM = '77777777-7777-4777-a777-777777777777';
const ID_MODIFIER = '88888888-8888-4888-a888-888888888888';

describe('orders.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('nextOrderNumber reads rows[0].result (scalar integer)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 5 }]);

    const result = await nextOrderNumber(ID_BRANCH);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.fn_next_order_number($1) AS result',
      [ID_BRANCH],
    );
    expect(result).toBe(5);
  });

  it('getOrderByIdFull reads rows[0].result (scalar json)', async () => {
    const full = { id_order: ID_ORDER, items: [] };
    mockedQuery.mockResolvedValueOnce([{ result: full }]);

    const result = await getOrderByIdFull(ID_ORDER);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.fn_get_order_by_id_full($1) AS result',
      [ID_ORDER],
    );
    expect(result).toEqual(full);
  });

  it('getOrdersFilters forwards all filters including coerced limit/page', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getOrdersFilters({
      idBranch: ID_BRANCH,
      orderType: 'mesa',
      status: 'abierta',
      idWaiter: ID_WAITER,
      date: '2026-12-17',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.fn_get_orders_filters($1, $2, $3, $4, $5, $6, $7)',
      [ID_BRANCH, 'mesa', 'abierta', ID_WAITER, '2026-12-17', 10, 2],
    );
  });

  it('getOrdersFilters defaults optional filters to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getOrdersFilters({ idBranch: ID_BRANCH });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.fn_get_orders_filters($1, $2, $3, $4, $5, $6, $7)',
      [ID_BRANCH, null, null, null, null, null, null],
    );
  });

  it('recalculateOrderTotals reads rows[0].result (scalar numeric)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 123.45 }]);

    const result = await recalculateOrderTotals(ID_ORDER);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_recalculate_order_totals($1) AS result',
      [ID_ORDER],
    );
    expect(result).toBe(123.45);
  });

  it('createOrder forwards createdBy from the service param (not the dto) + all optional fields', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const result = await createOrder(
      {
        idBranch: ID_BRANCH,
        orderType: 'MESA',
        idTable: ID_TABLE,
        idWaiter: ID_WAITER,
        idCustomer: ID_CUSTOMER,
        guests: 4,
      },
      'created-by-user',
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_create_order($1, $2, $3, $4, $5, $6, $7) AS result',
      [ID_BRANCH, 'MESA', 'created-by-user', ID_TABLE, ID_WAITER, ID_CUSTOMER, 4],
    );
    expect(result).toBe(ID_ORDER);
  });

  it('createOrder defaults optional fields to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    await createOrder({ idBranch: ID_BRANCH, orderType: 'MOSTRADOR' }, 'created-by-user');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_create_order($1, $2, $3, $4, $5, $6, $7) AS result',
      [ID_BRANCH, 'MOSTRADOR', 'created-by-user', null, null, null, null],
    );
  });

  it('addOrderItem forwards modifierIds as plain string[] (no cast) + all fields', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const result = await addOrderItem(ID_ORDER, {
      idProduct: ID_PRODUCT,
      quantity: 2,
      notes: 'Sin cebolla',
      seatNumber: 1,
      modifierIds: [ID_MODIFIER],
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_add_order_item($1, $2, $3, $4, $5, $6) AS result',
      [ID_ORDER, ID_PRODUCT, 2, 'Sin cebolla', 1, [ID_MODIFIER]],
    );
    expect(result).toBe(ID_ORDER_ITEM);
  });

  it('addOrderItem defaults optional fields to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    await addOrderItem(ID_ORDER, { idProduct: ID_PRODUCT, quantity: 1 });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_add_order_item($1, $2, $3, $4, $5, $6) AS result',
      [ID_ORDER, ID_PRODUCT, 1, null, null, null],
    );
  });

  it('updateOrderItemQuantity forwards the new quantity', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const result = await updateOrderItemQuantity(ID_ORDER_ITEM, { quantity: 3 });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_update_order_item_quantity($1, $2) AS result',
      [ID_ORDER_ITEM, 3],
    );
    expect(result).toBe(ID_ORDER_ITEM);
  });

  it('removeOrderItem reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Ítem eliminado correctamente.' }]);

    const result = await removeOrderItem(ID_ORDER_ITEM);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_remove_order_item($1) AS result',
      [ID_ORDER_ITEM],
    );
    expect(result).toBe('Ítem eliminado correctamente.');
  });
});
