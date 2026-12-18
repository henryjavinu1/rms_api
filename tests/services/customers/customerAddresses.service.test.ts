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
  createCustomerAddress,
  deleteCustomerAddress,
  getCustomerAddresses,
  updateCustomerAddress,
} from '@/services/customers/customerAddresses.service';

const mockedQuery = vi.mocked(query);

describe('customerAddresses.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getCustomerAddresses calls fn_get_customer_addresses and returns rows directly', async () => {
    const rows = [
      { id_customer_address: 'a-1', alias: 'Casa', address: 'Col. Palmira', reference: null, zone: null, is_default: true },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getCustomerAddresses('c-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM customers.fn_get_customer_addresses($1)',
      ['c-1'],
    );
    expect(result).toEqual(rows);
  });

  it('createCustomerAddress calls ps_create_customer_address and reads rows[0].result (scalar uuid), defaulting isDefault to false', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'a-1' }]);

    const result = await createCustomerAddress('c-1', { alias: 'Casa', address: 'Col. Palmira' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_create_customer_address($1, $2, $3, $4, $5, $6) AS result',
      ['c-1', 'Casa', 'Col. Palmira', null, null, false],
    );
    expect(result).toBe('a-1');
  });

  it('createCustomerAddress forwards reference, zone and isDefault when provided', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'a-2' }]);

    const result = await createCustomerAddress('c-1', {
      alias: 'Oficina',
      address: 'Boulevard Morazan',
      reference: 'Frente al banco',
      zone: 'Zona Viva',
      isDefault: true,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_create_customer_address($1, $2, $3, $4, $5, $6) AS result',
      ['c-1', 'Oficina', 'Boulevard Morazan', 'Frente al banco', 'Zona Viva', true],
    );
    expect(result).toBe('a-2');
  });

  it('updateCustomerAddress calls ps_update_customer_address and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'a-1' }]);

    const result = await updateCustomerAddress('a-1', { zone: 'Zona Viva' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_update_customer_address($1, $2, $3, $4, $5, $6) AS result',
      ['a-1', null, null, null, 'Zona Viva', null],
    );
    expect(result).toBe('a-1');
  });

  it('deleteCustomerAddress calls ps_delete_customer_address and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Dirección eliminada correctamente.' }]);

    const result = await deleteCustomerAddress('a-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_delete_customer_address($1) AS result',
      ['a-1'],
    );
    expect(result).toBe('Dirección eliminada correctamente.');
  });
});
