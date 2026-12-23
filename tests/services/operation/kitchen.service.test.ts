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
  getKitchenMonitor,
  getKitchenTicketsByStation,
  recoverKitchenItem,
  updateItemKitchenStatus,
} from '@/services/operation/kitchen.service';

const mockedQuery = vi.mocked(query);

const ID_STATION = '11111111-1111-4111-a111-111111111111';
const ID_ORDER_ITEM = '77777777-7777-4777-a777-777777777777';
const ID_BRANCH = '99999999-9999-4999-a999-999999999999';

describe('kitchen.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getKitchenTicketsByStation forwards id + default-coerced minutes, reads full rows array', async () => {
    const rows = [
      {
        id_order_item: ID_ORDER_ITEM,
        id_order: 'order-1',
        order_number: 1,
        order_type: 'MESA',
        table_number: 5,
        product_name: 'Lomo saltado',
        quantity: 1,
        notes: null,
        kitchen_status: 'ENVIADO',
        sent_at: '2026-12-17T10:00:00',
        minutes_elapsed: 2.5,
        color: 'NORMAL',
        modifiers: [],
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getKitchenTicketsByStation(ID_STATION, {});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.fn_get_kitchen_tickets_by_station($1, $2, $3)',
      [ID_STATION, null, null],
    );
    expect(result).toEqual(rows);
  });

  it('getKitchenTicketsByStation coerces warningMinutes/lateMinutes strings to number', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getKitchenTicketsByStation(ID_STATION, { warningMinutes: '15', lateMinutes: '30' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.fn_get_kitchen_tickets_by_station($1, $2, $3)',
      [ID_STATION, 15, 30],
    );
  });

  it('updateItemKitchenStatus reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const result = await updateItemKitchenStatus(ID_ORDER_ITEM, { newStatus: 'PREPARANDO' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_update_item_kitchen_status($1, $2) AS result',
      [ID_ORDER_ITEM, 'PREPARANDO'],
    );
    expect(result).toBe(ID_ORDER_ITEM);
  });

  it('recoverKitchenItem reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER_ITEM }]);

    const result = await recoverKitchenItem(ID_ORDER_ITEM);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_recover_kitchen_item($1) AS result',
      [ID_ORDER_ITEM],
    );
    expect(result).toBe(ID_ORDER_ITEM);
  });

  it('getKitchenMonitor reads the full rows array (RETURNS TABLE, single row)', async () => {
    const row = { pending_count: '2', preparing_count: '1', ready_count: '0', late_count: '0' };
    mockedQuery.mockResolvedValueOnce([row]);

    const result = await getKitchenMonitor(ID_BRANCH);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.fn_get_kitchen_monitor($1)',
      [ID_BRANCH],
    );
    expect(result).toEqual(row);
  });

  it('propagates P0001 errors from the query layer unchanged', async () => {
    const pgError = Object.assign(new Error('El ítem no existe.'), { code: 'P0001' });
    mockedQuery.mockRejectedValueOnce(pgError);

    await expect(updateItemKitchenStatus(ID_ORDER_ITEM, { newStatus: 'LISTO' })).rejects.toBe(
      pgError,
    );
  });
});
