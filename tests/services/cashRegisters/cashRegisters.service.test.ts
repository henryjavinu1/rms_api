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
  assignCashRegisterUser,
  createCashRegister,
  deleteCashRegister,
  getCashRegistersFilters,
  updateCashRegister,
} from '@/services/cashRegisters/cashRegisters.service';

const mockedQuery = vi.mocked(query);

const ID_BRANCH = '11111111-1111-4111-a111-111111111111';
const ID_CASH_REGISTER = '22222222-2222-4222-a222-222222222222';
const ID_USER = '33333333-3333-4333-a333-333333333333';
const ID_CASH_REGISTER_USER = '44444444-4444-4444-a444-444444444444';

describe('cashRegisters.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getCashRegistersFilters forwards idBranch + isActive=true coerced to boolean', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getCashRegistersFilters({ idBranch: ID_BRANCH, isActive: 'true' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_cash_registers_filters($1, $2)',
      [ID_BRANCH, true],
    );
  });

  it('getCashRegistersFilters defaults both filters to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getCashRegistersFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_cash_registers_filters($1, $2)',
      [null, null],
    );
  });

  it('createCashRegister reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_CASH_REGISTER }]);

    const result = await createCashRegister({
      idBranch: ID_BRANCH,
      name: 'Caja 1',
      description: 'Caja principal',
      arqueoObligatorio: true,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_create_cash_register($1, $2, $3, $4) AS result',
      [ID_BRANCH, 'Caja 1', 'Caja principal', true],
    );
    expect(result).toBe(ID_CASH_REGISTER);
  });

  it('createCashRegister defaults optional fields to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_CASH_REGISTER }]);

    await createCashRegister({ idBranch: ID_BRANCH, name: 'Caja 1' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_create_cash_register($1, $2, $3, $4) AS result',
      [ID_BRANCH, 'Caja 1', null, null],
    );
  });

  it('updateCashRegister forwards id + optional fields', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Caja actualizada correctamente.' }]);

    const result = await updateCashRegister(ID_CASH_REGISTER, {
      name: 'Caja renombrada',
      isActive: false,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_update_cash_register($1, $2, $3, $4, $5) AS result',
      [ID_CASH_REGISTER, 'Caja renombrada', null, null, false],
    );
    expect(result).toBe('Caja actualizada correctamente.');
  });

  it('updateCashRegister defaults every optional field to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Caja actualizada correctamente.' }]);

    await updateCashRegister(ID_CASH_REGISTER, {});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_update_cash_register($1, $2, $3, $4, $5) AS result',
      [ID_CASH_REGISTER, null, null, null, null],
    );
  });

  it('deleteCashRegister reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Caja eliminada correctamente.' }]);

    const result = await deleteCashRegister(ID_CASH_REGISTER);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_delete_cash_register($1) AS result',
      [ID_CASH_REGISTER],
    );
    expect(result).toBe('Caja eliminada correctamente.');
  });

  it('assignCashRegisterUser forwards idCashRegister + body idUser + assignedBy (from req.auth, passed in separately) + observations', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_CASH_REGISTER_USER }]);

    const result = await assignCashRegisterUser(
      ID_CASH_REGISTER,
      { idUser: ID_USER, observations: 'Turno mañana' },
      'assigner-id',
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_assign_cash_register_user($1, $2, $3, $4) AS result',
      [ID_CASH_REGISTER, ID_USER, 'assigner-id', 'Turno mañana'],
    );
    expect(result).toBe(ID_CASH_REGISTER_USER);
  });

  it('assignCashRegisterUser defaults observations to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_CASH_REGISTER_USER }]);

    await assignCashRegisterUser(ID_CASH_REGISTER, { idUser: ID_USER }, 'assigner-id');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_assign_cash_register_user($1, $2, $3, $4) AS result',
      [ID_CASH_REGISTER, ID_USER, 'assigner-id', null],
    );
  });
});
