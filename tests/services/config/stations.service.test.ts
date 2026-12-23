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
  createStation,
  deleteStation,
  getStationById,
  getStationsFilters,
  updateStation,
} from '@/services/config/stations.service';

const mockedQuery = vi.mocked(query);

describe('stations.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getStationById calls fn_get_station_by_id and returns the single row', async () => {
    const row = {
      id_station: 's-1',
      id_branch: 'b-1',
      name: 'Caja 1',
      id_printer: 'p-1',
      printer_name: 'Cocina 1',
      has_screen: true,
      is_active: true,
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const result = await getStationById('s-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM config.fn_get_station_by_id($1)',
      ['s-1'],
    );
    expect(result).toEqual(row);
  });

  it('getStationsFilters forwards coerced filters to fn_get_stations_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getStationsFilters({ idBranch: 'b-1', isActive: 'false', limit: '10', page: '2' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM config.fn_get_stations_filters($1, $2, $3, $4)',
      ['b-1', false, 10, 2],
    );
  });

  it('createStation calls ps_create_station and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 's-1' }]);

    const result = await createStation({ idBranch: 'b-1', name: 'Caja 1', idPrinter: 'p-1' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT config.ps_create_station($1, $2, $3, $4) AS result',
      ['b-1', 'Caja 1', null, 'p-1'],
    );
    expect(result).toBe('s-1');
  });

  it('updateStation calls ps_update_station and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 's-1' }]);

    const result = await updateStation('s-1', { name: 'Caja Principal' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT config.ps_update_station($1, $2, $3, $4, $5) AS result',
      ['s-1', 'Caja Principal', null, null, null],
    );
    expect(result).toBe('s-1');
  });

  it('deleteStation calls ps_delete_station and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Estación eliminada correctamente.' }]);

    const result = await deleteStation('s-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT config.ps_delete_station($1) AS result',
      ['s-1'],
    );
    expect(result).toBe('Estación eliminada correctamente.');
  });
});
