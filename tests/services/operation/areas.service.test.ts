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
import { createArea, deleteArea, getAreas, updateArea } from '@/services/operation/areas.service';

const mockedQuery = vi.mocked(query);

const ID_BRANCH = '11111111-1111-4111-a111-111111111111';
const ID_AREA = '22222222-2222-4222-a222-222222222222';

describe('areas.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getAreas forwards idBranch + isActive=true coerced to boolean', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getAreas({ idBranch: ID_BRANCH, isActive: 'true' });

    expect(mockedQuery).toHaveBeenCalledWith('SELECT * FROM operation.fn_get_areas($1, $2)', [
      ID_BRANCH,
      true,
    ]);
  });

  it('getAreas defaults isActive to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getAreas({ idBranch: ID_BRANCH });

    expect(mockedQuery).toHaveBeenCalledWith('SELECT * FROM operation.fn_get_areas($1, $2)', [
      ID_BRANCH,
      null,
    ]);
  });

  it('createArea reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_AREA }]);

    const result = await createArea({ idBranch: ID_BRANCH, name: 'Terraza', displayOrder: 1 });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_create_area($1, $2, $3) AS result',
      [ID_BRANCH, 'Terraza', 1],
    );
    expect(result).toBe(ID_AREA);
  });

  it('createArea defaults displayOrder to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_AREA }]);

    await createArea({ idBranch: ID_BRANCH, name: 'Terraza' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_create_area($1, $2, $3) AS result',
      [ID_BRANCH, 'Terraza', null],
    );
  });

  it('updateArea forwards id + optional fields', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_AREA }]);

    const result = await updateArea(ID_AREA, { name: 'Salón', displayOrder: 2, isActive: false });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_update_area($1, $2, $3, $4) AS result',
      [ID_AREA, 'Salón', 2, false],
    );
    expect(result).toBe(ID_AREA);
  });

  it('updateArea defaults every optional field to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_AREA }]);

    await updateArea(ID_AREA, {});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT operation.ps_update_area($1, $2, $3, $4) AS result',
      [ID_AREA, null, null, null],
    );
  });

  it('deleteArea reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Área eliminada correctamente.' }]);

    const result = await deleteArea(ID_AREA);

    expect(mockedQuery).toHaveBeenCalledWith('SELECT operation.ps_delete_area($1) AS result', [
      ID_AREA,
    ]);
    expect(result).toBe('Área eliminada correctamente.');
  });
});
