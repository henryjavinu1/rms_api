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
  assignEmployeeTurno,
  createTurno,
  deleteTurno,
  getTurnos,
} from '@/services/cashRegisters/turnos.service';

const mockedQuery = vi.mocked(query);

const ID_BRANCH = '11111111-1111-4111-a111-111111111111';
const ID_TURNO = '22222222-2222-4222-a222-222222222222';
const ID_USER = '33333333-3333-4333-a333-333333333333';
const ID_EMPLOYEE_TURNO = '44444444-4444-4444-a444-444444444444';

describe('turnos.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getTurnos forwards idBranch', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getTurnos({ idBranch: ID_BRANCH });

    expect(mockedQuery).toHaveBeenCalledWith('SELECT * FROM cash_registers.fn_get_turnos($1)', [
      ID_BRANCH,
    ]);
  });

  it('getTurnos defaults idBranch to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getTurnos({});

    expect(mockedQuery).toHaveBeenCalledWith('SELECT * FROM cash_registers.fn_get_turnos($1)', [
      null,
    ]);
  });

  it('createTurno reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_TURNO }]);

    const result = await createTurno({
      idBranch: ID_BRANCH,
      name: 'Mañana',
      startTime: '06:00',
      endTime: '14:00',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_create_turno($1, $2, $3, $4) AS result',
      [ID_BRANCH, 'Mañana', '06:00', '14:00'],
    );
    expect(result).toBe(ID_TURNO);
  });

  it('deleteTurno reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Turno eliminado correctamente.' }]);

    const result = await deleteTurno(ID_TURNO);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_delete_turno($1) AS result',
      [ID_TURNO],
    );
    expect(result).toBe('Turno eliminado correctamente.');
  });

  it('assignEmployeeTurno forwards body idUser + route idTurno, in SQL param order (p_id_user, p_id_turno)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_EMPLOYEE_TURNO }]);

    const result = await assignEmployeeTurno(ID_TURNO, { idUser: ID_USER });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_assign_employee_turno($1, $2) AS result',
      [ID_USER, ID_TURNO],
    );
    expect(result).toBe(ID_EMPLOYEE_TURNO);
  });
});
