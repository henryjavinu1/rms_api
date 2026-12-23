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
  createTaxRate,
  deleteTaxRate,
  getTaxRateById,
  getTaxRatesFilters,
  updateTaxRate,
} from '@/services/security/taxRates.service';

const mockedQuery = vi.mocked(query);

describe('taxRates.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getTaxRateById calls fn_get_tax_rate_by_id and returns the single row', async () => {
    const row = {
      id_tax_rate: 't-1',
      name: 'ISV 15%',
      tax_type: 'ISV_GENERAL',
      calc_type: 'PERCENTAGE',
      percentage: '15.00',
      fixed_amount: null,
      fiscal_code: null,
      is_default: true,
      is_active: true,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const result = await getTaxRateById('t-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM security.fn_get_tax_rate_by_id($1)',
      ['t-1'],
    );
    expect(result).toEqual(row);
  });

  it('getTaxRatesFilters forwards coerced filters to fn_get_tax_rates_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getTaxRatesFilters({ name: 'ISV', taxType: 'ISV_GENERAL', isActive: 'true', limit: '10', page: '2' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM security.fn_get_tax_rates_filters($1, $2, $3, $4, $5)',
      ['ISV', 'ISV_GENERAL', true, 10, 2],
    );
  });

  it('createTaxRate calls ps_create_tax_rate and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 't-1' }]);

    const result = await createTaxRate({
      name: 'ISV 15%',
      taxType: 'ISV_GENERAL',
      calcType: 'PERCENTAGE',
      percentage: 15,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT security.ps_create_tax_rate($1, $2, $3, $4, $5, $6, $7, $8) AS result',
      ['ISV 15%', 'ISV_GENERAL', 'PERCENTAGE', 15, null, null, null, null],
    );
    expect(result).toBe('t-1');
  });

  it('updateTaxRate calls ps_update_tax_rate and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Tasa de impuesto actualizada correctamente.' }]);

    const result = await updateTaxRate('t-1', { name: 'ISV 18%' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT security.ps_update_tax_rate($1, $2, $3, $4, $5, $6, $7, $8, $9) AS result',
      ['t-1', 'ISV 18%', null, null, null, null, null, null, null],
    );
    expect(result).toBe('Tasa de impuesto actualizada correctamente.');
  });

  it('deleteTaxRate calls ps_delete_tax_rate and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Tasa de impuesto eliminada correctamente.' }]);

    const result = await deleteTaxRate('t-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT security.ps_delete_tax_rate($1) AS result',
      ['t-1'],
    );
    expect(result).toBe('Tasa de impuesto eliminada correctamente.');
  });
});
