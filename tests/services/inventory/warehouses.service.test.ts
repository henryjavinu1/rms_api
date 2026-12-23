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
  createWarehouse,
  deleteWarehouse,
  getWarehousesFilters,
  updateWarehouse,
} from '@/services/inventory/warehouses.service';

const mockedQuery = vi.mocked(query);

describe('warehouses.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getWarehousesFilters forwards coerced filters to fn_get_warehouses_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getWarehousesFilters({
      idBranch: 'b-1',
      name: 'Central',
      isActive: 'true',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_warehouses_filters($1, $2, $3, $4, $5)',
      ['b-1', 'Central', true, 10, 2],
    );
  });

  it('getWarehousesFilters defaults every filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getWarehousesFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_warehouses_filters($1, $2, $3, $4, $5)',
      [null, null, null, null, null],
    );
  });

  it('createWarehouse calls ps_create_warehouse and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'w-1' }]);

    const result = await createWarehouse({
      idBranch: 'b-1',
      idWarehouseType: 'wt-1',
      name: 'Almacén Central',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_warehouse($1, $2, $3, $4, $5) AS result',
      ['b-1', 'wt-1', 'Almacén Central', null, null],
    );
    expect(result).toBe('w-1');
  });

  it('createWarehouse forwards capacity/description when provided', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'w-2' }]);

    await createWarehouse({
      idBranch: 'b-1',
      idWarehouseType: 'wt-1',
      name: 'Almacén Norte',
      capacity: 500,
      description: 'Bodega secundaria',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_warehouse($1, $2, $3, $4, $5) AS result',
      ['b-1', 'wt-1', 'Almacén Norte', 500, 'Bodega secundaria'],
    );
  });

  it('updateWarehouse calls ps_update_warehouse and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Almacén actualizado correctamente.' }]);

    const result = await updateWarehouse('w-1', { name: 'Almacén Central 2' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_warehouse($1, $2, $3, $4, $5) AS result',
      ['w-1', 'Almacén Central 2', null, null, null],
    );
    expect(result).toBe('Almacén actualizado correctamente.');
  });

  it('deleteWarehouse calls ps_delete_warehouse and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Almacén eliminado correctamente.' }]);

    const result = await deleteWarehouse('w-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_warehouse($1) AS result',
      ['w-1'],
    );
    expect(result).toBe('Almacén eliminado correctamente.');
  });
});
