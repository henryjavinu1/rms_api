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
  createWarehouseType,
  deleteWarehouseType,
  getWarehouseTypes,
  updateWarehouseType,
} from '@/services/inventory/warehouseTypes.service';

const mockedQuery = vi.mocked(query);

describe('warehouseTypes.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getWarehouseTypes forwards coerced filters to fn_get_warehouse_types', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getWarehouseTypes({ name: 'Refrigerado', isActive: 'true' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_warehouse_types($1, $2)',
      ['Refrigerado', true],
    );
  });

  it('getWarehouseTypes defaults every filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getWarehouseTypes({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_warehouse_types($1, $2)',
      [null, null],
    );
  });

  it('createWarehouseType calls ps_create_warehouse_type and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'wt-1' }]);

    const result = await createWarehouseType({ name: 'Refrigerado' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_warehouse_type($1, $2) AS result',
      ['Refrigerado', null],
    );
    expect(result).toBe('wt-1');
  });

  it('createWarehouseType forwards the description when provided', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'wt-2' }]);

    await createWarehouseType({ name: 'Seco', description: 'Almacén de abarrotes secos' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_warehouse_type($1, $2) AS result',
      ['Seco', 'Almacén de abarrotes secos'],
    );
  });

  it('updateWarehouseType calls ps_update_warehouse_type and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Tipo de almacén actualizado correctamente.' }]);

    const result = await updateWarehouseType('wt-1', { name: 'Refrigerado 2' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_warehouse_type($1, $2, $3, $4) AS result',
      ['wt-1', 'Refrigerado 2', null, null],
    );
    expect(result).toBe('Tipo de almacén actualizado correctamente.');
  });

  it('deleteWarehouseType calls ps_delete_warehouse_type and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Tipo de almacén eliminado correctamente.' }]);

    const result = await deleteWarehouseType('wt-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_warehouse_type($1) AS result',
      ['wt-1'],
    );
    expect(result).toBe('Tipo de almacén eliminado correctamente.');
  });
});
