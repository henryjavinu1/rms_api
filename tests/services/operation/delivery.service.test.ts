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
  confirmDelivery,
  createDeliveryOrder,
  dispatchDelivery,
  getDeliveriesFilters,
  getDeliveryByOrder,
  getDispatchBoard,
  reportDeliveryNotDelivered,
  settleDelivery,
} from '@/services/operation/delivery.service';

const mockedQuery = vi.mocked(query);

const ID_ORDER = '55555555-5555-4555-a555-555555555555';
const ID_BRANCH = '99999999-9999-4999-a999-999999999999';
const ID_CUSTOMER = '22222222-2222-4222-a222-222222222222';
const ID_DRIVER = '33333333-3333-4333-a333-333333333333';
const ID_USER = '44444444-4444-4444-a444-444444444444';

describe('delivery.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getDeliveryByOrder reads rows[0].result (json single object)', async () => {
    const delivery = { id_delivery: 'd-1', id_order: ID_ORDER };
    mockedQuery.mockResolvedValueOnce([{ result: delivery }]);

    const result = await getDeliveryByOrder(ID_ORDER);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.fn_get_delivery_by_order($1) AS result',
      [ID_ORDER],
    );
    expect(result).toEqual(delivery);
  });

  it('getDispatchBoard reads the full rows array', async () => {
    const rows = [{ id_order: ID_ORDER, order_number: 1, status: 'EN_CAMINO' }];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getDispatchBoard(ID_BRANCH);

    expect(mockedQuery).toHaveBeenCalledWith('SELECT * FROM operation.fn_get_dispatch_board($1)', [
      ID_BRANCH,
    ]);
    expect(result).toEqual(rows);
  });

  it('createDeliveryOrder forwards all 10 positional params with createdBy injected, reads rows[0].result', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const result = await createDeliveryOrder(
      {
        idBranch: ID_BRANCH,
        idCustomer: ID_CUSTOMER,
        phone: '70000000',
        deliveryAddress: 'Av. Siempre Viva 123',
      },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_create_delivery_order($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) AS result',
      [
        ID_BRANCH,
        ID_USER,
        ID_CUSTOMER,
        null,
        'Av. Siempre Viva 123',
        '70000000',
        null,
        null,
        null,
        null,
      ],
    );
    expect(result).toBe(ID_ORDER);
  });

  it('dispatchDelivery forwards idDriver + defaults cashFundGiven to null, reads rows[0].result', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const result = await dispatchDelivery(ID_ORDER, { idDriver: ID_DRIVER });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_dispatch_delivery($1, $2, $3) AS result',
      [ID_ORDER, ID_DRIVER, null],
    );
    expect(result).toBe(ID_ORDER);
  });

  it('confirmDelivery reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const result = await confirmDelivery(ID_ORDER);

    expect(mockedQuery).toHaveBeenCalledWith('SELECT operation.ps_confirm_delivery($1) AS result', [
      ID_ORDER,
    ]);
    expect(result).toBe(ID_ORDER);
  });

  it('settleDelivery reads the full rows array (RETURNS TABLE, single row)', async () => {
    const row = { o_id_order: ID_ORDER, o_difference: 0 };
    mockedQuery.mockResolvedValueOnce([row]);

    const result = await settleDelivery(ID_ORDER, { cashReceived: 100 });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.ps_settle_delivery($1, $2, $3)',
      [ID_ORDER, 100, null],
    );
    expect(result).toEqual(row);
  });

  it('reportDeliveryNotDelivered forwards reprogram + authorizedBy defaulted to null, reads rows[0].result', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_ORDER }]);

    const result = await reportDeliveryNotDelivered(ID_ORDER, {
      reason: 'Cliente no contestó',
      reprogram: true,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_report_delivery_not_delivered($1, $2, $3, $4) AS result',
      [ID_ORDER, 'Cliente no contestó', true, null],
    );
    expect(result).toBe(ID_ORDER);
  });

  it('getDeliveriesFilters forwards default-coerced limit/page, reads the full rows array', async () => {
    const rows = [{ id_order: ID_ORDER, order_number: 1, total_count: '1' }];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getDeliveriesFilters({ idBranch: ID_BRANCH });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.fn_get_deliveries_filters($1, $2, $3, $4, $5)',
      [ID_BRANCH, null, null, null, null],
    );
    expect(result).toEqual(rows);
  });

  it('getDeliveriesFilters coerces limit/page strings to number', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getDeliveriesFilters({ idBranch: ID_BRANCH, limit: '10', page: '2' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.fn_get_deliveries_filters($1, $2, $3, $4, $5)',
      [ID_BRANCH, null, null, 10, 2],
    );
  });

  it('propagates P0001 errors from the query layer unchanged', async () => {
    const pgError = Object.assign(new Error('El teléfono es obligatorio para domicilio.'), {
      code: 'P0001',
    });
    mockedQuery.mockRejectedValueOnce(pgError);

    await expect(
      createDeliveryOrder({ idBranch: ID_BRANCH, idCustomer: ID_CUSTOMER }, ID_USER),
    ).rejects.toBe(pgError);
  });
});
