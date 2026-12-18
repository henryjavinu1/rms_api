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
  createCustomer,
  deleteCustomer,
  getCustomerByIdFull,
  getCustomerByPhone,
  getCustomersFilters,
  getDefaultCustomerId,
  toggleCustomerStatus,
  updateCustomer,
} from '@/services/customers/customers.service';

const mockedQuery = vi.mocked(query);

describe('customers.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getCustomerByIdFull calls fn_get_customer_by_id_full and reads rows[0].result (json)', async () => {
    const full = {
      id_customer: 'c-1',
      code: 'ctjp00001',
      first_name: 'Juan',
      second_name: null,
      first_surname: 'Perez',
      second_surname: null,
      rtn_dni: null,
      phone: '99999999',
      address: 'Col. Centro',
      email: null,
      active_status: true,
      id_type_customer: null,
      type_customer: null,
      addresses: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: full }]);

    const result = await getCustomerByIdFull('c-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.fn_get_customer_by_id_full($1) AS result',
      ['c-1'],
    );
    expect(result).toEqual(full);
  });

  it('getCustomerByPhone returns the full object when found', async () => {
    const full = { id_customer: 'c-1', code: 'ctjp00001' };
    mockedQuery.mockResolvedValueOnce([{ result: full }]);

    const result = await getCustomerByPhone('99999999');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.fn_get_customer_by_phone($1) AS result',
      ['99999999'],
    );
    expect(result).toEqual(full);
  });

  it('getCustomerByPhone returns null (not throwing) when no customer matches', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: null }]);

    const result = await getCustomerByPhone('00000000');

    expect(result).toBeNull();
  });

  it('getCustomersFilters forwards coerced filters to fn_get_customers_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getCustomersFilters({
      name: 'Juan',
      rtnDni: '0801',
      phone: '9999',
      activeStatus: 'true',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM customers.fn_get_customers_filters($1, $2, $3, $4, $5, $6)',
      ['Juan', '0801', '9999', true, 10, 2],
    );
  });

  it('getCustomersFilters defaults every optional filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getCustomersFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM customers.fn_get_customers_filters($1, $2, $3, $4, $5, $6)',
      [null, null, null, null, null, null],
    );
  });

  it('createCustomer forwards all fields and reads rows[0] (summary row)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_customer: 'c-1', o_code: 'ctjp00001' }]);

    const result = await createCustomer({
      firstName: 'Juan',
      firstSurname: 'Perez',
      phone: '99999999',
      address: 'Col. Centro',
      secondName: 'Carlos',
      secondSurname: 'Lopez',
      email: 'juan@test.com',
      rtnDni: '0801199900001',
      idTypeCustomer: 't-1',
      observations: 'Cliente frecuente',
      activeStatus: true,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM customers.ps_create_customer($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
      [
        'Juan',
        'Perez',
        '99999999',
        'Col. Centro',
        'Carlos',
        'Lopez',
        'juan@test.com',
        '0801199900001',
        't-1',
        'Cliente frecuente',
        true,
      ],
    );
    expect(result).toEqual({ o_id_customer: 'c-1', o_code: 'ctjp00001' });
  });

  it('createCustomer defaults every optional field to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_customer: 'c-1', o_code: 'ctjp00001' }]);

    await createCustomer({
      firstName: 'Juan',
      firstSurname: 'Perez',
      phone: '99999999',
      address: 'Col. Centro',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM customers.ps_create_customer($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
      ['Juan', 'Perez', '99999999', 'Col. Centro', null, null, null, null, null, null, null],
    );
  });

  it('updateCustomer forwards id + optional fields and reads rows[0].result', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const result = await updateCustomer('c-1', { phone: '88888888', email: 'nuevo@test.com' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_update_customer($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) AS result',
      ['c-1', null, null, null, null, '88888888', null, 'nuevo@test.com', null, null, null],
    );
    expect(result).toBe('c-1');
  });

  it('toggleCustomerStatus forwards id + activeStatus and reads rows[0].result', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const result = await toggleCustomerStatus('c-1', false);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT customers.ps_toggle_customer_status($1, $2) AS result',
      ['c-1', false],
    );
    expect(result).toBe('c-1');
  });

  it('deleteCustomer reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const result = await deleteCustomer('c-1');

    expect(mockedQuery).toHaveBeenCalledWith('SELECT customers.ps_delete_customer($1) AS result', [
      'c-1',
    ]);
    expect(result).toBe('c-1');
  });

  it('getDefaultCustomerId calls fn_get_default_customer_id with no params', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'default-c-1' }]);

    const result = await getDefaultCustomerId();

    expect(mockedQuery).toHaveBeenCalledWith('SELECT customers.fn_get_default_customer_id() AS result');
    expect(result).toBe('default-c-1');
  });
});
