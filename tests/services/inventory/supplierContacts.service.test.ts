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
  createSupplierContact,
  deleteSupplierContact,
  getSupplierContacts,
  updateSupplierContact,
} from '@/services/inventory/supplierContacts.service';

const mockedQuery = vi.mocked(query);

describe('supplierContacts.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getSupplierContacts calls fn_get_supplier_contacts and returns rows directly', async () => {
    const rows = [{ id_contact: 'c-1', name: 'Juan Perez', phone: null, email: null, role: null }];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getSupplierContacts('s-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_supplier_contacts($1)',
      ['s-1'],
    );
    expect(result).toEqual(rows);
  });

  it('createSupplierContact calls ps_create_supplier_contact and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'c-1' }]);

    const result = await createSupplierContact('s-1', { name: 'Juan Perez' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_supplier_contact($1, $2, $3, $4, $5) AS result',
      ['s-1', 'Juan Perez', null, null, null],
    );
    expect(result).toBe('c-1');
  });

  it('updateSupplierContact calls ps_update_supplier_contact and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Contacto actualizado correctamente.' }]);

    const result = await updateSupplierContact('c-1', { phone: '9999-9999' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_supplier_contact($1, $2, $3, $4, $5, $6) AS result',
      ['c-1', null, '9999-9999', null, null, null],
    );
    expect(result).toBe('Contacto actualizado correctamente.');
  });

  it('deleteSupplierContact calls ps_delete_supplier_contact and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Contacto eliminado correctamente.' }]);

    const result = await deleteSupplierContact('c-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_supplier_contact($1) AS result',
      ['c-1'],
    );
    expect(result).toBe('Contacto eliminado correctamente.');
  });
});
