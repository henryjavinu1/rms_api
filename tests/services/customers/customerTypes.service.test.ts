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
  createCustomerType,
  deleteCustomerType,
  getCustomerTypes,
  updateCustomerType,
} from '@/services/customers/customerTypes.service';

const mockedQuery = vi.mocked(query);

describe('customerTypes.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getCustomerTypes forwards isActive=true coerced to boolean', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getCustomerTypes({ isActive: 'true' });

    expect(mockedQuery).toHaveBeenCalledWith('SELECT * FROM customers.fn_get_customer_types($1)', [
      true,
    ]);
  });

  it('getCustomerTypes defaults to null when isActive is omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getCustomerTypes({});

    expect(mockedQuery).toHaveBeenCalledWith('SELECT * FROM customers.fn_get_customer_types($1)', [
      null,
    ]);
  });

  it('createCustomerType reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'type-1' }]);

    const result = await createCustomerType({ typeCustomer: 'Mayorista', observations: 'VIP' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_create_customer_type($1, $2) AS result',
      ['Mayorista', 'VIP'],
    );
    expect(result).toBe('type-1');
  });

  it('createCustomerType defaults observations to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'type-1' }]);

    await createCustomerType({ typeCustomer: 'Mayorista' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_create_customer_type($1, $2) AS result',
      ['Mayorista', null],
    );
  });

  it('updateCustomerType forwards id + optional fields', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'type-1' }]);

    const result = await updateCustomerType('type-1', {
      typeCustomer: 'Minorista',
      observations: 'actualizado',
      isActive: false,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_update_customer_type($1, $2, $3, $4) AS result',
      ['type-1', 'Minorista', 'actualizado', false],
    );
    expect(result).toBe('type-1');
  });

  it('updateCustomerType defaults every optional field to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'type-1' }]);

    await updateCustomerType('type-1', {});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_update_customer_type($1, $2, $3, $4) AS result',
      ['type-1', null, null, null],
    );
  });

  it('deleteCustomerType reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Tipo de cliente eliminado correctamente.' }]);

    const result = await deleteCustomerType('type-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_delete_customer_type($1) AS result',
      ['type-1'],
    );
    expect(result).toBe('Tipo de cliente eliminado correctamente.');
  });
});
