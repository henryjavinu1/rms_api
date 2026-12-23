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
  createBranch,
  deleteBranch,
  getBranchById,
  getBranchesFilters,
  updateBranch,
} from '@/services/inventory/branch.service';

const mockedQuery = vi.mocked(query);

describe('branch.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getBranchById calls fn_get_branch_by_id and returns the single row', async () => {
    const row = {
      id_branch: 'b-1',
      name: 'Sucursal Centro',
      address: 'Av. Principal 123',
      city: 'Lima',
      state: 'Lima',
      phone: '555-1234',
      email: 'centro@rms.com',
      responsible_id: 'e-1',
      turno_warning_lead_minutes: 15,
      is_active: true,
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const result = await getBranchById('b-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_branch_by_id($1)',
      ['b-1'],
    );
    expect(result).toEqual(row);
  });

  it('getBranchesFilters forwards coerced filters to fn_get_branches_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getBranchesFilters({
      name: 'Centro',
      isActive: 'true',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_branches_filters($1, $2, $3, $4)',
      ['Centro', true, 10, 2],
    );
  });

  it('createBranch calls ps_create_branch and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'b-1' }]);

    const result = await createBranch({
      name: 'Sucursal Centro',
      address: 'Av. Principal 123',
      city: 'Lima',
      state: 'Lima',
      phone: '555-1234',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_branch($1, $2, $3, $4, $5, $6, $7, $8, $9) AS result',
      ['Sucursal Centro', 'Av. Principal 123', 'Lima', 'Lima', '555-1234', null, null, null, null],
    );
    expect(result).toBe('b-1');
  });

  it('updateBranch calls ps_update_branch and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'b-1' }]);

    const result = await updateBranch('b-1', { name: 'Sucursal Norte' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_branch($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) AS result',
      ['b-1', 'Sucursal Norte', null, null, null, null, null, null, null, null, null],
    );
    expect(result).toBe('b-1');
  });

  it('deleteBranch calls ps_delete_branch and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Sucursal eliminada correctamente.' }]);

    const result = await deleteBranch('b-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_branch($1) AS result',
      ['b-1'],
    );
    expect(result).toBe('Sucursal eliminada correctamente.');
  });
});
