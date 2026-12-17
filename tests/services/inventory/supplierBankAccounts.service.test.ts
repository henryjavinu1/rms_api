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
  createSupplierBankAccount,
  deleteSupplierBankAccount,
  getSupplierBankAccounts,
  updateSupplierBankAccount,
} from '@/services/inventory/supplierBankAccounts.service';

const mockedQuery = vi.mocked(query);

describe('supplierBankAccounts.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getSupplierBankAccounts calls fn_get_supplier_bank_accounts and returns rows directly', async () => {
    const rows = [
      {
        id_account: 'a-1',
        bank_name: 'Banco Atlantida',
        account_number: '123456',
        account_type: 'AHORRO',
        currency: 'HNL',
        is_primary: true,
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getSupplierBankAccounts('s-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_supplier_bank_accounts($1)',
      ['s-1'],
    );
    expect(result).toEqual(rows);
  });

  it('createSupplierBankAccount calls ps_create_supplier_bank_account and reads rows[0].result (scalar uuid), defaulting isPrimary to false', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'a-1' }]);

    const result = await createSupplierBankAccount('s-1', {
      bankName: 'Banco Atlantida',
      accountNumber: '123456',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_supplier_bank_account($1, $2, $3, $4, $5, $6) AS result',
      ['s-1', 'Banco Atlantida', '123456', null, null, false],
    );
    expect(result).toBe('a-1');
  });

  it('createSupplierBankAccount forwards isPrimary true when provided', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'a-1' }]);

    await createSupplierBankAccount('s-1', {
      bankName: 'Banco Atlantida',
      accountNumber: '123456',
      accountType: 'AHORRO',
      currency: 'HNL',
      isPrimary: true,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_supplier_bank_account($1, $2, $3, $4, $5, $6) AS result',
      ['s-1', 'Banco Atlantida', '123456', 'AHORRO', 'HNL', true],
    );
  });

  it('updateSupplierBankAccount calls ps_update_supplier_bank_account and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Cuenta bancaria actualizada correctamente.' }]);

    const result = await updateSupplierBankAccount('a-1', { isPrimary: true });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_supplier_bank_account($1, $2, $3, $4, $5, $6) AS result',
      ['a-1', null, null, null, null, true],
    );
    expect(result).toBe('Cuenta bancaria actualizada correctamente.');
  });

  it('deleteSupplierBankAccount calls ps_delete_supplier_bank_account and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Cuenta bancaria eliminada correctamente.' }]);

    const result = await deleteSupplierBankAccount('a-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_supplier_bank_account($1) AS result',
      ['a-1'],
    );
    expect(result).toBe('Cuenta bancaria eliminada correctamente.');
  });
});
