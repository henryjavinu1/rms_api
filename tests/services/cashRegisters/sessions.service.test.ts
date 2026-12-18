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
  closeCashRegisterSession,
  forceCloseSession,
  getActiveSession,
  getExpectedAmountSession,
  getPendingBeforeClose,
  getSessionMovementsDetail,
  getSessionSalesByPaymentMethod,
  getSessionsFilters,
  openCashRegisterSession,
} from '@/services/cashRegisters/sessions.service';

const mockedQuery = vi.mocked(query);

const ID_CASH_REGISTER = '22222222-2222-4222-a222-222222222222';
const ID_USER = '33333333-3333-4333-a333-333333333333';
const ID_SESSION = '55555555-5555-4555-a555-555555555555';
const ID_ADMIN = '66666666-6666-4666-a666-666666666666';

describe('sessions.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getActiveSession forwards idCashRegister', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getActiveSession(ID_CASH_REGISTER);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_active_session($1)',
      [ID_CASH_REGISTER],
    );
  });

  it('getSessionsFilters forwards every filter + coerces limit/page to int', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getSessionsFilters({
      idCashRegister: ID_CASH_REGISTER,
      idUser: ID_USER,
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_sessions_filters($1, $2, $3, $4, $5, $6)',
      [ID_CASH_REGISTER, ID_USER, '2026-01-01', '2026-01-31', 10, 2],
    );
  });

  it('getSessionsFilters defaults every filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getSessionsFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_sessions_filters($1, $2, $3, $4, $5, $6)',
      [null, null, null, null, null, null],
    );
  });

  it('openCashRegisterSession reads rows[0].result (scalar uuid), idUser passed in separately', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_SESSION }]);

    const result = await openCashRegisterSession(
      { idCashRegister: ID_CASH_REGISTER, openingAmount: 100, observations: 'Apertura normal' },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_open_cash_register_session($1, $2, $3, $4) AS result',
      [ID_CASH_REGISTER, ID_USER, 100, 'Apertura normal'],
    );
    expect(result).toBe(ID_SESSION);
  });

  it('openCashRegisterSession defaults observations to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_SESSION }]);

    await openCashRegisterSession({ idCashRegister: ID_CASH_REGISTER, openingAmount: 0 }, ID_USER);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_open_cash_register_session($1, $2, $3, $4) AS result',
      [ID_CASH_REGISTER, ID_USER, 0, null],
    );
  });

  it('getExpectedAmountSession reads rows[0].result (scalar double precision)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 150.5 }]);

    const result = await getExpectedAmountSession(ID_SESSION);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.fn_get_expected_amount_session($1) AS result',
      [ID_SESSION],
    );
    expect(result).toBe(150.5);
  });

  it('getPendingBeforeClose forwards idCashRegisterSession', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getPendingBeforeClose(ID_SESSION);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_pending_before_close($1)',
      [ID_SESSION],
    );
  });

  it('closeCashRegisterSession reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Sesión cerrada correctamente.' }]);

    const result = await closeCashRegisterSession(ID_SESSION, {
      closingAmount: 200,
      observations: 'Todo cuadra',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_close_cash_register_session($1, $2, $3) AS result',
      [ID_SESSION, 200, 'Todo cuadra'],
    );
    expect(result).toBe('Sesión cerrada correctamente.');
  });

  it('closeCashRegisterSession defaults observations to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Sesión cerrada correctamente.' }]);

    await closeCashRegisterSession(ID_SESSION, { closingAmount: 200 });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_close_cash_register_session($1, $2, $3) AS result',
      [ID_SESSION, 200, null],
    );
  });

  it('forceCloseSession forwards id + closingAmount + reason + adminUser (passed in separately)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Sesión cerrada de forma forzada.' }]);

    const result = await forceCloseSession(
      ID_SESSION,
      { closingAmount: 50, reason: 'Empleado no se presentó' },
      ID_ADMIN,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_force_close_session($1, $2, $3, $4) AS result',
      [ID_SESSION, 50, 'Empleado no se presentó', ID_ADMIN],
    );
    expect(result).toBe('Sesión cerrada de forma forzada.');
  });

  it('getSessionMovementsDetail forwards idCashRegisterSession', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getSessionMovementsDetail(ID_SESSION);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_session_movements_detail($1)',
      [ID_SESSION],
    );
  });

  it('getSessionSalesByPaymentMethod forwards idCashRegisterSession', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getSessionSalesByPaymentMethod(ID_SESSION);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_session_sales_by_payment_method($1)',
      [ID_SESSION],
    );
  });
});
