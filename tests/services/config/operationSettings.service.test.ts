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
  getOperationSettings,
  upsertOperationSettings,
} from '@/services/config/operationSettings.service';

const mockedQuery = vi.mocked(query);

describe('operationSettings.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getOperationSettings calls fn_get_operation_settings and returns the single row', async () => {
    const row = {
      id_operation_setting: 'o-1',
      id_branch: 'b-1',
      currency_code: 'HNL',
      currency_symbol: 'L',
      tip_enabled: true,
      tip_percentage: '10.00',
      max_cashier_discount_pct: '0.00',
      kitchen_warning_minutes: 10,
      kitchen_late_minutes: 20,
      inventory_deduction_moment: 'AL_ENVIAR_COCINA',
      delivery_fee_default: '0.00',
      order_number_reset: 'DIARIO',
      allow_negative_stock: true,
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const result = await getOperationSettings('b-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM config.fn_get_operation_settings($1)',
      ['b-1'],
    );
    expect(result).toEqual(row);
  });

  it('getOperationSettings returns null when the branch has no settings row yet', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    const result = await getOperationSettings('b-missing');

    expect(result).toBeNull();
  });

  it('upsertOperationSettings calls ps_upsert_operation_settings and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'o-1' }]);

    const result = await upsertOperationSettings('b-1', {
      currencyCode: 'HNL',
      tipEnabled: true,
      tipPercentage: 10,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT config.ps_upsert_operation_settings($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) AS result',
      ['b-1', 'HNL', null, true, 10, null, null, null, null, null, null, null],
    );
    expect(result).toBe('o-1');
  });
});
