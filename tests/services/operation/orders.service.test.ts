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
  cancelOrder,
  cancelOrderItemAuthorized,
  createOrder,
  getOrderByIdFull,
  getOrdersFilters,
  markItemDelivered,
  mergeTables,
  moveTable,
  nextOrderNumber,
  recalculateOrderTotals,
  removeOrderItem,
  requestAccount,
  resumeOrder,
  sendOrderToKitchen,
  transferOrderItems,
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
const ID_USER = '99999999-9999-4999-a999-999999999999';
const ID_SUPERVISOR = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
const ID_TABLE_DEST = 'bbbbbbbb-bbbb-4bbb-abbb-bbbbbbbbbbbb';
const ID_ORDER_ORIGIN = 'cccccccc-cccc-4ccc-accc-cccccccccccc';
const ID_ORDER_DEST = 'dddddddd-dddd-4ddd-addd-dddddddddddd';
const ID_WAREHOUSE = 'eeeeeeee-eeee-4eee-aeee-eeeeeeeeeeee';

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

  it('cancelOrderItemAuthorized forwards cancelledBy from the service param + authorizedBy/idWarehouse from the dto', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const result = await cancelOrderItemAuthorized(
      ID_ORDER_ITEM,
      { cancelReason: 'Cliente cambió de opinión', authorizedBy: ID_SUPERVISOR, idWarehouse: ID_WAREHOUSE },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_cancel_order_item_authorized($1, $2, $3, $4, $5) AS result',
      [ID_ORDER_ITEM, 'Cliente cambió de opinión', ID_USER, ID_SUPERVISOR, ID_WAREHOUSE],
    );
    expect(result).toBe(ID_ORDER);
  });

  it('cancelOrderItemAuthorized defaults idWarehouse to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    await cancelOrderItemAuthorized(
      ID_ORDER_ITEM,
      { cancelReason: 'Error de pedido', authorizedBy: ID_SUPERVISOR },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_cancel_order_item_authorized($1, $2, $3, $4, $5) AS result',
      [ID_ORDER_ITEM, 'Error de pedido', ID_USER, ID_SUPERVISOR, null],
    );
  });

  it('sendOrderToKitchen reads the full row (RETURNS TABLE)', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_kitchen_tickets_created: 2, o_items_sent: 5 },
    ]);

    const result = await sendOrderToKitchen(ID_ORDER, { idWarehouse: ID_WAREHOUSE });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.ps_send_order_to_kitchen($1, $2)',
      [ID_ORDER, ID_WAREHOUSE],
    );
    expect(result).toEqual({ o_kitchen_tickets_created: 2, o_items_sent: 5 });
  });

  it('sendOrderToKitchen defaults idWarehouse to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_kitchen_tickets_created: 1, o_items_sent: 1 }]);

    await sendOrderToKitchen(ID_ORDER, {});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.ps_send_order_to_kitchen($1, $2)',
      [ID_ORDER, null],
    );
  });

  it('markItemDelivered reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const result = await markItemDelivered(ID_ORDER_ITEM);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_mark_item_delivered($1) AS result',
      [ID_ORDER_ITEM],
    );
    expect(result).toBe(ID_ORDER_ITEM);
  });

  it('requestAccount reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const result = await requestAccount(ID_ORDER);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_request_account($1) AS result',
      [ID_ORDER],
    );
    expect(result).toBe(ID_ORDER);
  });

  it('resumeOrder reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const result = await resumeOrder(ID_ORDER);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_resume_order($1) AS result',
      [ID_ORDER],
    );
    expect(result).toBe(ID_ORDER);
  });

  it('cancelOrder forwards cancelledBy from the service param + authorizedBy from the dto', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const result = await cancelOrder(
      ID_ORDER,
      { reason: 'Cliente se retiró', authorizedBy: ID_SUPERVISOR },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_cancel_order($1, $2, $3, $4) AS result',
      [ID_ORDER, 'Cliente se retiró', ID_USER, ID_SUPERVISOR],
    );
    expect(result).toBe(ID_ORDER);
  });

  it('cancelOrder defaults authorizedBy to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    await cancelOrder(ID_ORDER, { reason: 'Pedido duplicado' }, ID_USER);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_cancel_order($1, $2, $3, $4) AS result',
      [ID_ORDER, 'Pedido duplicado', ID_USER, null],
    );
  });

  it('moveTable forwards movedBy from the service param + reason/authorizedBy from the dto', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const result = await moveTable(
      ID_ORDER,
      { toTable: ID_TABLE_DEST, reason: 'Cliente pidió cambio', authorizedBy: ID_SUPERVISOR },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_move_table($1, $2, $3, $4, $5) AS result',
      [ID_ORDER, ID_TABLE_DEST, ID_USER, 'Cliente pidió cambio', ID_SUPERVISOR],
    );
    expect(result).toBe(ID_ORDER);
  });

  it('moveTable defaults reason/authorizedBy to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    await moveTable(ID_ORDER, { toTable: ID_TABLE_DEST }, ID_USER);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_move_table($1, $2, $3, $4, $5) AS result',
      [ID_ORDER, ID_TABLE_DEST, ID_USER, null, null],
    );
  });

  it('mergeTables forwards movedBy from the service param + reason/authorizedBy from the dto', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_DEST }]);

    const result = await mergeTables(
      {
        idOrderOrigin: ID_ORDER_ORIGIN,
        idOrderDestination: ID_ORDER_DEST,
        reason: 'Mesas unidas por grupo grande',
        authorizedBy: ID_SUPERVISOR,
      },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_merge_tables($1, $2, $3, $4, $5) AS result',
      [ID_ORDER_ORIGIN, ID_ORDER_DEST, ID_USER, 'Mesas unidas por grupo grande', ID_SUPERVISOR],
    );
    expect(result).toBe(ID_ORDER_DEST);
  });

  it('mergeTables defaults reason/authorizedBy to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_DEST }]);

    await mergeTables(
      { idOrderOrigin: ID_ORDER_ORIGIN, idOrderDestination: ID_ORDER_DEST },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_merge_tables($1, $2, $3, $4, $5) AS result',
      [ID_ORDER_ORIGIN, ID_ORDER_DEST, ID_USER, null, null],
    );
  });

  it('transferOrderItems forwards movedBy from the service param + itemIds as plain string[] (no cast)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 2 }]);

    const result = await transferOrderItems(
      {
        itemIds: [ID_ORDER_ITEM, ID_MODIFIER],
        idOrderDestination: ID_ORDER_DEST,
        reason: 'Clientes se cambiaron de mesa',
      },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_transfer_order_items($1, $2, $3, $4) AS result',
      [[ID_ORDER_ITEM, ID_MODIFIER], ID_ORDER_DEST, ID_USER, 'Clientes se cambiaron de mesa'],
    );
    expect(result).toBe(2);
  });

  it('transferOrderItems defaults reason to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 1 }]);

    await transferOrderItems(
      { itemIds: [ID_ORDER_ITEM], idOrderDestination: ID_ORDER_DEST },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_transfer_order_items($1, $2, $3, $4) AS result',
      [[ID_ORDER_ITEM], ID_ORDER_DEST, ID_USER, null],
    );
  });
});
