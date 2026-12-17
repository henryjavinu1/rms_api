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
import { getAuditLogFilters } from '@/services/security/auditLog.service';

const mockedQuery = vi.mocked(query);

describe('auditLog.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getAuditLogFilters forwards coerced filters to fn_get_audit_log_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getAuditLogFilters({
      entity: 'security.users',
      idUser: 'u-1',
      dateFrom: '2026-01-01',
      dateTo: '2026-12-31',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM security.fn_get_audit_log_filters($1, $2, $3, $4, $5, $6)',
      ['security.users', 'u-1', '2026-01-01', '2026-12-31', 10, 2],
    );
  });

  it('getAuditLogFilters passes nulls when no filters are provided', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getAuditLogFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM security.fn_get_audit_log_filters($1, $2, $3, $4, $5, $6)',
      [null, null, null, null, null, null],
    );
  });

  it('getAuditLogFilters returns the rows from fn_get_audit_log_filters', async () => {
    const row = {
      id_audit_log: 'a-1',
      id_user: 'u-1',
      nick_name: 'henry',
      action_code: 'VOID_SALE',
      entity: 'sales.invoices',
      entity_id: 'i-1',
      field_name: null,
      old_value: null,
      new_value: null,
      reason: 'cliente se retiró',
      authorized_by: 'u-2',
      authorized_by_nick: 'manager1',
      created_at: '2026-12-01T10:00:00.000Z',
      total_count: '1',
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const result = await getAuditLogFilters({ entity: 'sales.invoices' });

    expect(result).toEqual([row]);
  });
});
