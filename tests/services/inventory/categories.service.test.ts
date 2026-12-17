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
  createCategory,
  deleteCategory,
  getCategoriesFilters,
  getCategoryTree,
  getLeafCategories,
  updateCategory,
} from '@/services/inventory/categories.service';

const mockedQuery = vi.mocked(query);

describe('categories.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getCategoryTree calls fn_get_category_tree and returns the flat json array', async () => {
    const tree = [
      {
        id_category: 'c-1',
        name: 'Bebidas',
        parent_id: null,
        display_order: 0,
        is_active: true,
        depth: 0,
      },
      {
        id_category: 'c-2',
        name: 'Gaseosas',
        parent_id: 'c-1',
        display_order: 0,
        is_active: true,
        depth: 1,
      },
    ];
    mockedQuery.mockResolvedValueOnce([{ result: tree }]);

    const result = await getCategoryTree({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.fn_get_category_tree($1) AS result',
      [null],
    );
    expect(result).toEqual(tree);
  });

  it('getCategoryTree forwards the coerced isActive filter', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: [] }]);

    await getCategoryTree({ isActive: 'true' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.fn_get_category_tree($1) AS result',
      [true],
    );
  });

  it('getLeafCategories calls fn_get_leaf_categories with no params', async () => {
    const rows = [{ id_category: 'c-2', name: 'Gaseosas', parent_id: 'c-1' }];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getLeafCategories();

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_leaf_categories()',
      [],
    );
    expect(result).toEqual(rows);
  });

  it('getCategoriesFilters forwards coerced filters to fn_get_categories_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getCategoriesFilters({
      name: 'Bebi',
      parentId: 'c-1',
      onlyRoot: 'false',
      isActive: 'true',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_categories_filters($1, $2, $3, $4, $5, $6)',
      ['Bebi', 'c-1', false, true, 10, 2],
    );
  });

  it('getCategoriesFilters defaults onlyRoot to false when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getCategoriesFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_categories_filters($1, $2, $3, $4, $5, $6)',
      [null, null, false, null, null, null],
    );
  });

  it('createCategory calls ps_create_category and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const result = await createCategory({ name: 'Bebidas' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_category($1, $2, $3, $4, $5) AS result',
      ['Bebidas', null, null, null, null],
    );
    expect(result).toBe('c-1');
  });

  it('updateCategory calls ps_update_category and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Categoría actualizada correctamente.' }]);

    const result = await updateCategory('c-1', { name: 'Bebidas frías' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_category($1, $2, $3, $4, $5, $6) AS result',
      ['c-1', 'Bebidas frías', null, null, null, null],
    );
    expect(result).toBe('Categoría actualizada correctamente.');
  });

  it('deleteCategory calls ps_delete_category and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Categoría eliminada correctamente.' }]);

    const result = await deleteCategory('c-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_category($1) AS result',
      ['c-1'],
    );
    expect(result).toBe('Categoría eliminada correctamente.');
  });
});
