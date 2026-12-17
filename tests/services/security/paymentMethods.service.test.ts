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
  createPaymentMethod,
  deletePaymentMethod,
  getPaymentMethodById,
  getPaymentMethods,
  updatePaymentMethod,
} from '@/services/security/paymentMethods.service';

const mockedQuery = vi.mocked(query);

describe('paymentMethods.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getPaymentMethodById calls fn_get_payment_method_by_id and returns the single row', async () => {
    const row = { id_payment_method: 'p-1', name: 'Efectivo', description: null, is_active: true };
    mockedQuery.mockResolvedValueOnce([row]);

    const result = await getPaymentMethodById('p-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM security.fn_get_payment_method_by_id($1)',
      ['p-1'],
    );
    expect(result).toEqual(row);
  });

  it('getPaymentMethods forwards the coerced is_active filter to fn_get_payment_methods', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getPaymentMethods({ isActive: 'false' });

    expect(mockedQuery).toHaveBeenCalledWith('SELECT * FROM security.fn_get_payment_methods($1)', [
      false,
    ]);
  });

  it('getPaymentMethods forwards null when no filter is given (SQL applies its own default)', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getPaymentMethods({});

    expect(mockedQuery).toHaveBeenCalledWith('SELECT * FROM security.fn_get_payment_methods($1)', [
      null,
    ]);
  });

  it('createPaymentMethod calls ps_create_payment_method and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'p-1' }]);

    const result = await createPaymentMethod({ name: 'Efectivo' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT security.ps_create_payment_method($1, $2, $3) AS result',
      ['Efectivo', '', null],
    );
    expect(result).toBe('p-1');
  });

  it('updatePaymentMethod calls ps_update_payment_method and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'p-1' }]);

    const result = await updatePaymentMethod('p-1', { name: 'Tarjeta' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT security.ps_update_payment_method($1, $2, $3, $4) AS result',
      ['p-1', 'Tarjeta', null, null],
    );
    expect(result).toBe('p-1');
  });

  it('deletePaymentMethod calls ps_delete_payment_method and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Método de pago eliminado correctamente.' }]);

    const result = await deletePaymentMethod('p-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT security.ps_delete_payment_method($1) AS result',
      ['p-1'],
    );
    expect(result).toBe('Método de pago eliminado correctamente.');
  });
});
