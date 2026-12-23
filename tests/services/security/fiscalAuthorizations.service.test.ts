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
  createFiscalAuthorization,
  deleteFiscalAuthorization,
  getFiscalAuthorizationById,
  getFiscalAuthorizationsFilters,
  updateFiscalAuthorization,
} from '@/services/security/fiscalAuthorizations.service';

const mockedQuery = vi.mocked(query);

describe('fiscalAuthorizations.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getFiscalAuthorizationById calls fn_get_fiscal_authorization_by_id and returns the single row', async () => {
    const row = {
      id_fiscal_authorization: 'f-1',
      id_branch: 'b-1',
      document_type: 'FACTURA',
      cai: 'ABCD12-3456EF-789012-345678-ABCD12-34',
      establishment_number: '001',
      emission_point: '001',
      register_number: '01',
      range_start: '00000001',
      range_end: '00001000',
      authorization_date: '2026-01-01',
      expiration_date: '2027-01-01',
      is_active: true,
      notes: null,
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const result = await getFiscalAuthorizationById('f-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM security.fn_get_fiscal_authorization_by_id($1)',
      ['f-1'],
    );
    expect(result).toEqual(row);
  });

  it('getFiscalAuthorizationsFilters forwards coerced filters to fn_get_fiscal_authorizations_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getFiscalAuthorizationsFilters({
      idBranch: 'b-1',
      documentType: 'FACTURA',
      isActive: 'true',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM security.fn_get_fiscal_authorizations_filters($1, $2, $3, $4, $5)',
      ['b-1', 'FACTURA', true, 10, 2],
    );
  });

  it('createFiscalAuthorization calls ps_create_fiscal_authorization and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'f-1' }]);

    const result = await createFiscalAuthorization({
      idBranch: 'b-1',
      cai: 'ABCD12-3456EF-789012-345678-ABCD12-34',
      establishmentNumber: '001',
      emissionPoint: '001',
      registerNumber: '01',
      rangeStart: '1',
      rangeEnd: '1000',
      authorizationDate: '2026-01-01',
      expirationDate: '2027-01-01',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT security.ps_create_fiscal_authorization($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) AS result',
      [
        'b-1',
        'ABCD12-3456EF-789012-345678-ABCD12-34',
        '001',
        '001',
        '01',
        '1',
        '1000',
        '2026-01-01',
        '2027-01-01',
        null,
        null,
        null,
      ],
    );
    expect(result).toBe('f-1');
  });

  it('updateFiscalAuthorization calls ps_update_fiscal_authorization and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'f-1' }]);

    const result = await updateFiscalAuthorization('f-1', { cai: 'NEWCAI-123456-789012-345678-ABCD12-34' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT security.ps_update_fiscal_authorization($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) AS result',
      ['f-1', null, 'NEWCAI-123456-789012-345678-ABCD12-34', null, null, null, null, null, null, null, null, null],
    );
    expect(result).toBe('f-1');
  });

  it('deleteFiscalAuthorization calls ps_delete_fiscal_authorization and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'f-1' }]);

    const result = await deleteFiscalAuthorization('f-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT security.ps_delete_fiscal_authorization($1) AS result',
      ['f-1'],
    );
    expect(result).toBe('f-1');
  });
});
