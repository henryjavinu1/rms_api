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
  cancelReservation,
  createTable,
  deleteTable,
  getTablesFloor,
  markTableClean,
  reserveTable,
  setTableService,
  updateTable,
} from '@/services/operation/tables.service';

const mockedQuery = vi.mocked(query);

const ID_BRANCH = '11111111-1111-4111-a111-111111111111';
const ID_AREA = '22222222-2222-4222-a222-222222222222';
const ID_TABLE = '33333333-3333-4333-a333-333333333333';
const ID_WAITER = '44444444-4444-4444-a444-444444444444';

describe('tables.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getTablesFloor forwards all filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getTablesFloor({
      idBranch: ID_BRANCH,
      idArea: ID_AREA,
      status: 'disponible',
      idWaiter: ID_WAITER,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.fn_get_tables_floor($1, $2, $3, $4)',
      [ID_BRANCH, ID_AREA, 'disponible', ID_WAITER],
    );
  });

  it('getTablesFloor defaults optional filters to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getTablesFloor({ idBranch: ID_BRANCH });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM operation.fn_get_tables_floor($1, $2, $3, $4)',
      [ID_BRANCH, null, null, null],
    );
  });

  it('createTable reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const result = await createTable({
      idBranch: ID_BRANCH,
      idArea: ID_AREA,
      number: 5,
      capacity: 4,
      name: 'Mesa 5',
      posX: 10.5,
      posY: 20.5,
      shape: 'cuadrada',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_create_table($1, $2, $3, $4, $5, $6, $7, $8) AS result',
      [ID_BRANCH, ID_AREA, 5, 4, 'Mesa 5', 10.5, 20.5, 'cuadrada'],
    );
    expect(result).toBe(ID_TABLE);
  });

  it('createTable defaults optional fields to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    await createTable({ idBranch: ID_BRANCH, idArea: ID_AREA, number: 5, capacity: 4 });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_create_table($1, $2, $3, $4, $5, $6, $7, $8) AS result',
      [ID_BRANCH, ID_AREA, 5, 4, null, null, null, null],
    );
  });

  it('updateTable forwards id + optional fields', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const result = await updateTable(ID_TABLE, { number: 6, capacity: 2 });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_update_table($1, $2, $3, $4, $5, $6, $7, $8) AS result',
      [ID_TABLE, null, 6, 2, null, null, null, null],
    );
    expect(result).toBe(ID_TABLE);
  });

  it('deleteTable reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Mesa eliminada correctamente.' }]);

    const result = await deleteTable(ID_TABLE);

    expect(mockedQuery).toHaveBeenCalledWith('SELECT operation.ps_delete_table($1) AS result', [
      ID_TABLE,
    ]);
    expect(result).toBe('Mesa eliminada correctamente.');
  });

  it('reserveTable forwards customerName + reservationTime', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const result = await reserveTable(ID_TABLE, {
      customerName: 'Juan Pérez',
      reservationTime: '2026-12-20T19:00:00',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_reserve_table($1, $2, $3) AS result',
      [ID_TABLE, 'Juan Pérez', '2026-12-20T19:00:00'],
    );
    expect(result).toBe(ID_TABLE);
  });

  it('cancelReservation reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const result = await cancelReservation(ID_TABLE);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_cancel_reservation($1) AS result',
      [ID_TABLE],
    );
    expect(result).toBe(ID_TABLE);
  });

  it('markTableClean reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const result = await markTableClean(ID_TABLE);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_mark_table_clean($1) AS result',
      [ID_TABLE],
    );
    expect(result).toBe(ID_TABLE);
  });

  it('setTableService forwards outOfService=true + reason', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    const result = await setTableService(ID_TABLE, {
      outOfService: true,
      reason: 'Mantenimiento',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_set_table_service($1, $2, $3) AS result',
      [ID_TABLE, true, 'Mantenimiento'],
    );
    expect(result).toBe(ID_TABLE);
  });

  it('setTableService defaults reason to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TABLE }]);

    await setTableService(ID_TABLE, { outOfService: false });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_set_table_service($1, $2, $3) AS result',
      [ID_TABLE, false, null],
    );
  });
});
