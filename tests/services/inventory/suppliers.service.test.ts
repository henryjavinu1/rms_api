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
  createSupplier,
  deleteSupplier,
  getSupplierByIdFull,
  getSuppliersFilters,
  toggleSupplierStatus,
  updateSupplier,
} from '@/services/inventory/suppliers.service';

const mockedQuery = vi.mocked(query);

describe('suppliers.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getSupplierByIdFull calls fn_get_supplier_by_id_full and returns the nested json object', async () => {
    const full = {
      id_supplier: 's-1',
      name: 'Distribuidora ABC',
      business_name: 'ABC S.A.',
      tax_identifier: '0801-1234-56789',
      entity_type: 'JURIDICA',
      supplier_type: 'LOCAL',
      phone: null,
      email: null,
      address: null,
      contact: null,
      country: null,
      is_active: true,
      contacts: [],
      bank_accounts: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: full }]);

    const result = await getSupplierByIdFull('s-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.fn_get_supplier_by_id_full($1) AS result',
      ['s-1'],
    );
    expect(result).toEqual(full);
  });

  it('getSuppliersFilters forwards coerced filters to fn_get_suppliers_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getSuppliersFilters({
      name: 'Dist',
      taxIdentifier: '0801',
      supplierType: 'LOCAL',
      isActive: 'true',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_suppliers_filters($1, $2, $3, $4, $5, $6)',
      ['Dist', '0801', 'LOCAL', true, 10, 2],
    );
  });

  it('getSuppliersFilters defaults every optional filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getSuppliersFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_suppliers_filters($1, $2, $3, $4, $5, $6)',
      [null, null, null, null, null, null],
    );
  });

  it('createSupplier calls ps_create_supplier and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 's-1' }]);

    const result = await createSupplier({
      name: 'Distribuidora ABC',
      businessName: 'ABC S.A.',
      taxIdentifier: '0801-1234-56789',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_supplier($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) AS result',
      ['Distribuidora ABC', 'ABC S.A.', '0801-1234-56789', null, null, null, null, null, null, null],
    );
    expect(result).toBe('s-1');
  });

  it('updateSupplier calls ps_update_supplier and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 's-1' }]);

    const result = await updateSupplier('s-1', { phone: '9999-9999' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_supplier($1, $2, $3, $4, $5, $6, $7, $8) AS result',
      ['s-1', null, null, '9999-9999', null, null, null, null],
    );
    expect(result).toBe('s-1');
  });

  it('toggleSupplierStatus calls ps_toggle_supplier_status and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 's-1' }]);

    const result = await toggleSupplierStatus('s-1', false);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_toggle_supplier_status($1, $2) AS result',
      ['s-1', false],
    );
    expect(result).toBe('s-1');
  });

  it('deleteSupplier calls ps_delete_supplier and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Proveedor eliminado correctamente.' }]);

    const result = await deleteSupplier('s-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_supplier($1) AS result',
      ['s-1'],
    );
    expect(result).toBe('Proveedor eliminado correctamente.');
  });
});
