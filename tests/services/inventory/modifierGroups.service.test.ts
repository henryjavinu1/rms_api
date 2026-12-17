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
  createModifier,
  createModifierGroup,
  deleteModifier,
  deleteModifierGroup,
  getModifierGroupsFilters,
  getModifiersByGroup,
  updateModifier,
  updateModifierGroup,
} from '@/services/inventory/modifierGroups.service';

const mockedQuery = vi.mocked(query);

describe('modifierGroups.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getModifierGroupsFilters forwards coerced filters to fn_get_modifier_groups_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getModifierGroupsFilters({ name: 'Tamaño', limit: '10', page: '2' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_modifier_groups_filters($1, $2, $3)',
      ['Tamaño', 10, 2],
    );
  });

  it('getModifierGroupsFilters defaults every filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getModifierGroupsFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_modifier_groups_filters($1, $2, $3)',
      [null, null, null],
    );
  });

  it('createModifierGroup calls ps_create_modifier_group and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'mg-1' }]);

    const result = await createModifierGroup({ name: 'Tamaño', selectionType: 'UNICA' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_modifier_group($1, $2, $3, $4) AS result',
      ['Tamaño', 'UNICA', null, null],
    );
    expect(result).toBe('mg-1');
  });

  it('createModifierGroup forwards the coerced isRequired flag and maxSelections', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'mg-2' }]);

    await createModifierGroup({
      name: 'Toppings',
      selectionType: 'MULTIPLE',
      isRequired: 'true',
      maxSelections: 3,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_modifier_group($1, $2, $3, $4) AS result',
      ['Toppings', 'MULTIPLE', true, 3],
    );
  });

  it('updateModifierGroup calls ps_update_modifier_group and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'mg-1' }]);

    const result = await updateModifierGroup('mg-1', { name: 'Tamaño grande' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_modifier_group($1, $2, $3, $4, $5) AS result',
      ['mg-1', 'Tamaño grande', null, null, null],
    );
    expect(result).toBe('mg-1');
  });

  it('deleteModifierGroup calls ps_delete_modifier_group and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Grupo de modificadores eliminado correctamente.' }]);

    const result = await deleteModifierGroup('mg-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_modifier_group($1) AS result',
      ['mg-1'],
    );
    expect(result).toBe('Grupo de modificadores eliminado correctamente.');
  });

  it('getModifiersByGroup calls fn_get_modifiers_by_group and returns the rows', async () => {
    const rows = [
      {
        id_modifier: 'm-1',
        name: 'Grande',
        extra_price: 2.5,
        id_ingredient: null,
        ingredient_name: null,
        quantity: null,
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getModifiersByGroup('mg-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_modifiers_by_group($1)',
      ['mg-1'],
    );
    expect(result).toEqual(rows);
  });

  it('createModifier calls ps_create_modifier and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'm-1' }]);

    const result = await createModifier('mg-1', { name: 'Grande' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_modifier($1, $2, $3, $4, $5) AS result',
      ['mg-1', 'Grande', null, null, null],
    );
    expect(result).toBe('m-1');
  });

  it('createModifier forwards extraPrice/idIngredient/quantity when provided', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'm-2' }]);

    await createModifier('mg-1', {
      name: 'Extra queso',
      extraPrice: 1.5,
      idIngredient: 'ing-1',
      quantity: 0.1,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_modifier($1, $2, $3, $4, $5) AS result',
      ['mg-1', 'Extra queso', 1.5, 'ing-1', 0.1],
    );
  });

  it('updateModifier calls ps_update_modifier and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'm-1' }]);

    const result = await updateModifier('m-1', { name: 'Grande XL' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_modifier($1, $2, $3, $4, $5) AS result',
      ['m-1', 'Grande XL', null, null, null],
    );
    expect(result).toBe('m-1');
  });

  it('deleteModifier calls ps_delete_modifier and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Modificador eliminado correctamente.' }]);

    const result = await deleteModifier('m-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_modifier($1) AS result',
      ['m-1'],
    );
    expect(result).toBe('Modificador eliminado correctamente.');
  });
});
