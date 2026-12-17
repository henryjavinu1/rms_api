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
  getProductModifierGroups,
  setProductModifierGroups,
} from '@/services/inventory/productModifierGroups.service';

const mockedQuery = vi.mocked(query);

describe('productModifierGroups.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getProductModifierGroups calls fn_get_product_modifier_groups and returns the rows', async () => {
    const rows = [
      { id_modifier_group: 'mg-1', name: 'Tamaño', selection_type: 'UNICA', is_required: true },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getProductModifierGroups('p-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_product_modifier_groups($1)',
      ['p-1'],
    );
    expect(result).toEqual(rows);
  });

  it('setProductModifierGroups passes the uuid[] array directly with no manual cast, reads rows[0].result (scalar int)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 2 }]);

    const result = await setProductModifierGroups('p-1', {
      idModifierGroups: ['mg-1', 'mg-2'],
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_set_product_modifier_groups($1, $2) AS result',
      ['p-1', ['mg-1', 'mg-2']],
    );
    expect(result).toBe(2);
  });

  it('setProductModifierGroups forwards an empty array as-is (clears every assignment)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 0 }]);

    const result = await setProductModifierGroups('p-1', { idModifierGroups: [] });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_set_product_modifier_groups($1, $2) AS result',
      ['p-1', []],
    );
    expect(result).toBe(0);
  });
});
