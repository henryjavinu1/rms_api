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
  createPrinter,
  deletePrinter,
  getPrinterById,
  getPrintersFilters,
  updatePrinter,
} from '@/services/config/printers.service';

const mockedQuery = vi.mocked(query);

describe('printers.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getPrinterById calls fn_get_printer_by_id and returns the single row', async () => {
    const row = {
      id_printer: 'p-1',
      id_branch: 'b-1',
      name: 'Cocina 1',
      connection_type: 'RED',
      address: '192.168.1.50',
      paper_width: 80,
      usage: 'COMANDA',
      is_active: true,
    };
    mockedQuery.mockResolvedValueOnce([row]);

    const result = await getPrinterById('p-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM config.fn_get_printer_by_id($1)',
      ['p-1'],
    );
    expect(result).toEqual(row);
  });

  it('getPrintersFilters forwards coerced filters to fn_get_printers_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getPrintersFilters({
      idBranch: 'b-1',
      usage: 'COMANDA',
      isActive: 'true',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM config.fn_get_printers_filters($1, $2, $3, $4, $5)',
      ['b-1', 'COMANDA', true, 10, 2],
    );
  });

  it('createPrinter calls ps_create_printer and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'p-1' }]);

    const result = await createPrinter({
      idBranch: 'b-1',
      name: 'Cocina 1',
      connectionType: 'RED',
      paperWidth: 80,
      usage: 'COMANDA',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT config.ps_create_printer($1, $2, $3, $4, $5, $6) AS result',
      ['b-1', 'Cocina 1', 'RED', 80, 'COMANDA', null],
    );
    expect(result).toBe('p-1');
  });

  it('updatePrinter calls ps_update_printer and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'p-1' }]);

    const result = await updatePrinter('p-1', { name: 'Cocina Principal' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT config.ps_update_printer($1, $2, $3, $4, $5, $6, $7) AS result',
      ['p-1', 'Cocina Principal', null, null, null, null, null],
    );
    expect(result).toBe('p-1');
  });

  it('deletePrinter calls ps_delete_printer and reads rows[0].result (scalar text)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Impresora eliminada correctamente.' }]);

    const result = await deletePrinter('p-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT config.ps_delete_printer($1) AS result',
      ['p-1'],
    );
    expect(result).toBe('Impresora eliminada correctamente.');
  });
});
