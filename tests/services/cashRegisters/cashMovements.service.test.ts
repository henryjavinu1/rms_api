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
  annulCashMovement,
  createCashMovement,
  getCashMovementsFilters,
} from '@/services/cashRegisters/cashMovements.service';

const mockedQuery = vi.mocked(query);

const ID_SESSION = '55555555-5555-4555-a555-555555555555';
const ID_USER = '33333333-3333-4333-a333-333333333333';
const ID_MOVEMENT = '99999999-9999-4999-a999-999999999999';
const ID_CATEGORY = '88888888-8888-4888-a888-888888888888';
const ID_EMPLOYEE = '44444444-4444-4444-a444-444444444444';
const ID_SUPPLIER = '11111111-1111-4111-a111-111111111111';
const ID_FILE = '22222222-2222-4222-a222-222222222222';

describe('cashMovements.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getCashMovementsFilters forwards every filter + coerces limit/page to int', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getCashMovementsFilters({
      idCashRegisterSession: ID_SESSION,
      type: 'EGRESO',
      idExpenseCategory: ID_CATEGORY,
      status: 'ACTIVO',
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_cash_movements_filters($1, $2, $3, $4, $5, $6, $7, $8)',
      [ID_SESSION, 'EGRESO', ID_CATEGORY, 'ACTIVO', '2026-01-01', '2026-01-31', 10, 2],
    );
  });

  it('getCashMovementsFilters defaults every filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getCashMovementsFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM cash_registers.fn_get_cash_movements_filters($1, $2, $3, $4, $5, $6, $7, $8)',
      [null, null, null, null, null, null, null, null],
    );
  });

  it('createCashMovement forwards all params, idUser passed in separately (first positional param)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_MOVEMENT }]);

    const result = await createCashMovement(
      {
        type: 'EGRESO',
        amount: 50000,
        descriptions: 'Compra de insumos',
        idCashRegisterSession: ID_SESSION,
        expenseOrigin: 'CAJA',
        idExpenseCategory: ID_CATEGORY,
        idEmployee: ID_EMPLOYEE,
        idSupplier: ID_SUPPLIER,
        idFile: ID_FILE,
        observations: 'Factura adjunta',
      },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_create_cash_movement($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) AS result',
      [
        ID_USER,
        'EGRESO',
        50000,
        'Compra de insumos',
        ID_SESSION,
        'CAJA',
        ID_CATEGORY,
        ID_EMPLOYEE,
        ID_SUPPLIER,
        ID_FILE,
        'Factura adjunta',
      ],
    );
    expect(result).toBe(ID_MOVEMENT);
  });

  it('createCashMovement defaults every optional param to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_MOVEMENT }]);

    await createCashMovement(
      { type: 'INGRESO', amount: 1000, descriptions: 'Venta externa' },
      ID_USER,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_create_cash_movement($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) AS result',
      [ID_USER, 'INGRESO', 1000, 'Venta externa', null, null, null, null, null, null, null],
    );
  });

  it('annulCashMovement reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Movimiento anulado correctamente.' }]);

    const result = await annulCashMovement(ID_MOVEMENT, 'Monto incorrecto');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_annul_cash_movement($1, $2) AS result',
      [ID_MOVEMENT, 'Monto incorrecto'],
    );
    expect(result).toBe('Movimiento anulado correctamente.');
  });
});
