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
  createExpenseCategory,
  deleteExpenseCategory,
  getExpenseCategories,
  updateExpenseCategory,
} from '@/services/cashRegisters/expenseCategories.service';

const mockedQuery = vi.mocked(query);

const ID_CATEGORY = '88888888-8888-4888-a888-888888888888';

describe('expenseCategories.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getExpenseCategories forwards isActive coerced to boolean', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getExpenseCategories('true');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_expense_categories($1)',
      [true],
    );
  });

  it('getExpenseCategories defaults isActive to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getExpenseCategories(undefined);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_expense_categories($1)',
      [null],
    );
  });

  it('createExpenseCategory reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_CATEGORY }]);

    const result = await createExpenseCategory({ name: 'Servicios públicos' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_create_expense_category($1) AS result',
      ['Servicios públicos'],
    );
    expect(result).toBe(ID_CATEGORY);
  });

  it('updateExpenseCategory forwards name + isActive, reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Categoría de gasto actualizada correctamente.' }]);

    const result = await updateExpenseCategory(ID_CATEGORY, { name: 'Nuevo nombre', isActive: false });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_update_expense_category($1, $2, $3) AS result',
      [ID_CATEGORY, 'Nuevo nombre', false],
    );
    expect(result).toBe('Categoría de gasto actualizada correctamente.');
  });

  it('updateExpenseCategory defaults name/isActive to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Categoría de gasto actualizada correctamente.' }]);

    await updateExpenseCategory(ID_CATEGORY, {});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_update_expense_category($1, $2, $3) AS result',
      [ID_CATEGORY, null, null],
    );
  });

  it('deleteExpenseCategory reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Categoría de gasto eliminada correctamente.' }]);

    const result = await deleteExpenseCategory(ID_CATEGORY);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_delete_expense_category($1) AS result',
      [ID_CATEGORY],
    );
    expect(result).toBe('Categoría de gasto eliminada correctamente.');
  });
});
