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
  createInternalLocation,
  deleteInternalLocation,
  getInternalLocations,
  updateInternalLocation,
} from '@/services/inventory/internalLocations.service';

const mockedQuery = vi.mocked(query);

describe('internalLocations.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getInternalLocations forwards coerced filters to fn_get_internal_locations', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getInternalLocations({ idWarehouse: 'w-1', isActive: 'true' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_internal_locations($1, $2)',
      ['w-1', true],
    );
  });

  it('getInternalLocations defaults every filter to null when omitted (both params are SQL-optional)', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getInternalLocations({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_internal_locations($1, $2)',
      [null, null],
    );
  });

  it('createInternalLocation calls ps_create_internal_location and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'loc-1' }]);

    const result = await createInternalLocation({
      idWarehouse: 'w-1',
      name: 'Cava',
      code: 'CAV',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_internal_location($1, $2, $3, $4, $5) AS result',
      ['w-1', 'Cava', 'CAV', null, null],
    );
    expect(result).toBe('loc-1');
  });

  it('createInternalLocation forwards capacity/description when provided', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'loc-2' }]);

    await createInternalLocation({
      idWarehouse: 'w-1',
      name: 'Refrigerador 1',
      code: 'REF1',
      capacity: 50,
      description: 'Para lácteos',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_internal_location($1, $2, $3, $4, $5) AS result',
      ['w-1', 'Refrigerador 1', 'REF1', 50, 'Para lácteos'],
    );
  });

  it('updateInternalLocation calls ps_update_internal_location and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([
      { result: 'Ubicación interna actualizada correctamente.' },
    ]);

    const result = await updateInternalLocation('loc-1', { name: 'Cava 2' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_internal_location($1, $2, $3, $4, $5, $6) AS result',
      ['loc-1', 'Cava 2', null, null, null, null],
    );
    expect(result).toBe('Ubicación interna actualizada correctamente.');
  });

  it('deleteInternalLocation calls ps_delete_internal_location and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([
      { result: 'Ubicación interna eliminada correctamente.' },
    ]);

    const result = await deleteInternalLocation('loc-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_internal_location($1) AS result',
      ['loc-1'],
    );
    expect(result).toBe('Ubicación interna eliminada correctamente.');
  });
});
