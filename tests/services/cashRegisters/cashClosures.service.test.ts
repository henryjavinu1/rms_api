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
import { createCashClosure, voidCashClosure } from '@/services/cashRegisters/cashClosures.service';

const mockedQuery = vi.mocked(query);

const ID_SESSION = '55555555-5555-4555-a555-555555555555';
const ID_CLOSED_BY = '33333333-3333-4333-a333-333333333333';
const ID_CLOSURE = '77777777-7777-4777-a777-777777777777';

describe('cashClosures.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('createCashClosure reads rows[0].result (scalar uuid), closedBy passed in separately', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_CLOSURE }]);

    const result = await createCashClosure(
      { idCashRegisterSession: ID_SESSION, cashCounted: 500, observations: 'Cuadre exacto' },
      ID_CLOSED_BY,
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_create_cash_closure($1, $2, $3, $4) AS result',
      [ID_SESSION, 500, ID_CLOSED_BY, 'Cuadre exacto'],
    );
    expect(result).toBe(ID_CLOSURE);
  });

  it('createCashClosure defaults observations to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: ID_CLOSURE }]);

    await createCashClosure({ idCashRegisterSession: ID_SESSION, cashCounted: 0 }, ID_CLOSED_BY);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_create_cash_closure($1, $2, $3, $4) AS result',
      [ID_SESSION, 0, ID_CLOSED_BY, null],
    );
  });

  it('voidCashClosure reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Arqueo anulado correctamente.' }]);

    const result = await voidCashClosure(ID_CLOSURE, 'Error de digitación');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT cash_registers.ps_void_cash_closure($1, $2) AS result',
      [ID_CLOSURE, 'Error de digitación'],
    );
    expect(result).toBe('Arqueo anulado correctamente.');
  });
});
