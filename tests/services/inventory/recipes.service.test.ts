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
  calculateRecipeCost,
  getRecipeByProduct,
  getRecipeUsage,
  recalculateRecipeCosts,
  upsertRecipe,
} from '@/services/inventory/recipes.service';

const mockedQuery = vi.mocked(query);

describe('recipes.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getRecipeByProduct calls fn_get_recipe_by_product and reads rows[0].result (scalar json)', async () => {
    const recipe = {
      id_recipe: 'r-1',
      id_product: 'p-1',
      yield_portions: 4,
      notes: null,
      items: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: recipe }]);

    const result = await getRecipeByProduct('p-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.fn_get_recipe_by_product($1) AS result',
      ['p-1'],
    );
    expect(result).toEqual(recipe);
  });

  it('getRecipeByProduct returns null when the product has no recipe', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: null }]);

    const result = await getRecipeByProduct('p-no-recipe');

    expect(result).toBeNull();
  });

  it('calculateRecipeCost calls fn_calculate_recipe_cost and reads rows[0].result (scalar numeric)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 12.5 }]);

    const result = await calculateRecipeCost('r-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.fn_calculate_recipe_cost($1) AS result',
      ['r-1'],
    );
    expect(result).toBe(12.5);
  });

  it('upsertRecipe calls ps_upsert_recipe with items serialized to jsonb and reads rows[0].result', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'r-1' }]);

    const result = await upsertRecipe('p-1', {
      yieldPortions: 4,
      notes: 'Receta base',
      items: [
        { idIngredient: '11111111-1111-1111-1111-111111111111', idUnit: '22222222-2222-2222-2222-222222222222', quantity: 2, wastePct: 5 },
        { idIngredient: '33333333-3333-3333-3333-333333333333', idUnit: '44444444-4444-4444-4444-444444444444', quantity: 1 },
      ],
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_upsert_recipe($1, $2, $3, $4) AS result',
      [
        'p-1',
        4,
        'Receta base',
        JSON.stringify([
          { id_ingredient: '11111111-1111-1111-1111-111111111111', id_unit: '22222222-2222-2222-2222-222222222222', quantity: 2, waste_pct: 5 },
          { id_ingredient: '33333333-3333-3333-3333-333333333333', id_unit: '44444444-4444-4444-4444-444444444444', quantity: 1, waste_pct: 0 },
        ]),
      ],
    );
    expect(result).toBe('r-1');
  });

  it('upsertRecipe defaults yieldPortions/notes/items to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'r-1' }]);

    await upsertRecipe('p-1', {});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_upsert_recipe($1, $2, $3, $4) AS result',
      ['p-1', null, null, null],
    );
  });

  it('upsertRecipe rejects a non-array items payload with a P0001-coded error, never reaching the db', async () => {
    await expect(
      upsertRecipe('p-1', { items: 'not-an-array' as unknown as [] }),
    ).rejects.toMatchObject({ code: 'P0001', message: 'items debe ser un arreglo.' });

    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('upsertRecipe rejects an item with an invalid idIngredient uuid, never reaching the db', async () => {
    await expect(
      upsertRecipe('p-1', {
        items: [{ idIngredient: 'not-a-uuid', idUnit: '22222222-2222-2222-2222-222222222222', quantity: 2 }],
      }),
    ).rejects.toMatchObject({ code: 'P0001' });

    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('upsertRecipe rejects an item with a non-numeric quantity, never reaching the db', async () => {
    await expect(
      upsertRecipe('p-1', {
        items: [
          {
            idIngredient: '11111111-1111-1111-1111-111111111111',
            idUnit: '22222222-2222-2222-2222-222222222222',
            quantity: 'two' as unknown as number,
          },
        ],
      }),
    ).rejects.toMatchObject({ code: 'P0001' });

    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('recalculateRecipeCosts calls ps_recalculate_recipe_costs with no params and reads rows[0] directly (RETURNS TABLE)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_updated_count: 7 }]);

    const result = await recalculateRecipeCosts();

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_recalculate_recipe_costs()',
      [],
    );
    expect(result).toEqual({ o_updated_count: 7 });
  });

  it('getRecipeUsage calls fn_get_recipe_usage and reads the full rows array (RETURNS TABLE)', async () => {
    const rows = [
      { id_product: 'p-1', product_name: 'Hamburguesa', quantity: 0.2, unit_abbr: 'kg' },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getRecipeUsage('ing-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_recipe_usage($1)',
      ['ing-1'],
    );
    expect(result).toEqual(rows);
  });
});
