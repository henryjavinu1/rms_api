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
  createUnit,
  createUnitConversion,
  deleteUnit,
  deleteUnitConversion,
  getUnitById,
  getUnitConversions,
  getUnitsFilters,
  updateUnit,
} from '@/services/inventory/units.service';

const mockedQuery = vi.mocked(query);

describe('units.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getUnitById calls fn_get_unit_by_id and returns the single row', async () => {
    const row = {
      id_unit: 'u-1',
      name: 'Kilogramo',
      abbreviation: 'kg',
      description: null,
      type: 'PESO',
      is_active: true,
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const result = await getUnitById('u-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_unit_by_id($1)',
      ['u-1'],
    );
    expect(result).toEqual(row);
  });

  it('getUnitsFilters forwards coerced filters to fn_get_units_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getUnitsFilters({
      name: 'Kilo',
      type: 'PESO',
      isActive: 'true',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_units_filters($1, $2, $3, $4, $5)',
      ['Kilo', 'PESO', true, 10, 2],
    );
  });

  it('createUnit calls ps_create_unit and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'u-1' }]);

    const result = await createUnit({ name: 'Kilogramo', abbreviation: 'kg' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_unit($1, $2, $3, $4) AS result',
      ['Kilogramo', 'kg', null, null],
    );
    expect(result).toBe('u-1');
  });

  it('updateUnit calls ps_update_unit and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Unidad actualizada correctamente.' }]);

    const result = await updateUnit('u-1', { name: 'Kilo' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_unit($1, $2, $3, $4, $5, $6) AS result',
      ['u-1', 'Kilo', null, null, null, null],
    );
    expect(result).toBe('Unidad actualizada correctamente.');
  });

  it('deleteUnit calls ps_delete_unit and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Unidad eliminada correctamente.' }]);

    const result = await deleteUnit('u-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_unit($1) AS result',
      ['u-1'],
    );
    expect(result).toBe('Unidad eliminada correctamente.');
  });

  it('getUnitConversions forwards the optional unit filter to fn_get_unit_conversions', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getUnitConversions({ unit: 'u-1' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_unit_conversions($1)',
      ['u-1'],
    );
  });

  it('getUnitConversions passes null when no unit filter is given', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getUnitConversions({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_unit_conversions($1)',
      [null],
    );
  });

  it('createUnitConversion calls ps_create_unit_conversion and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const result = await createUnitConversion({
      fromUnit: 'u-1',
      toUnit: 'u-2',
      factor: 0.001,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_unit_conversion($1, $2, $3) AS result',
      ['u-1', 'u-2', 0.001],
    );
    expect(result).toBe('c-1');
  });

  it('deleteUnitConversion calls ps_delete_unit_conversion and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Conversión eliminada correctamente.' }]);

    const result = await deleteUnitConversion('c-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_unit_conversion($1) AS result',
      ['c-1'],
    );
    expect(result).toBe('Conversión eliminada correctamente.');
  });
});
