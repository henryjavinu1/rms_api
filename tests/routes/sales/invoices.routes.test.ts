import http from 'node:http';
import jwt from 'jsonwebtoken';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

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
import { Server } from '@/index';
import { request } from '../../helpers/httpRequest';

const mockedQuery = vi.mocked(query);

function authHeader(): Record<string, string> {
  const token = jwt.sign(
    { idUser: 'u-1', nickName: 'henry', idRole: 'r-1' },
    process.env.JWT_SECRET as string,
    { expiresIn: '1h' },
  );
  return { Authorization: `Bearer ${token}` };
}

function requestWithHeaders(
  server: http.Server,
  method: string,
  path: string,
  body: unknown,
  headers: Record<string, string>,
): Promise<{ status: number; body: unknown }> {
  return new Promise((resolve, reject) => {
    const address = server.address();
    if (address === null || typeof address === 'string') {
      reject(new Error('Server is not listening on a network port'));
      return;
    }

    const payload = body === undefined ? undefined : JSON.stringify(body);

    const req = http.request(
      {
        host: '127.0.0.1',
        port: address.port,
        path,
        method,
        headers: {
          ...headers,
          ...(payload === undefined
            ? {}
            : {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
              }),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let parsedBody: unknown = null;
          try {
            parsedBody = raw.length > 0 ? JSON.parse(raw) : null;
          } catch {
            parsedBody = raw;
          }
          resolve({ status: res.statusCode ?? 0, body: parsedBody });
        });
      },
    );

    req.on('error', reject);
    if (payload !== undefined) {
      req.write(payload);
    }
    req.end();
  });
}

const ID_INVOICE = '88888888-8888-4888-a888-888888888888';
const ID_NOTE = '99999999-9999-4999-a999-999999999999';

describe('Invoices + fiscal-notes routes — JWT-protected + validation', () => {
  let server: http.Server;

  beforeAll(() => {
    const instance = new Server();
    server = instance.app.listen(0);
  });

  afterAll(() => {
    server.close();
  });

  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('GET /api/v1/sales/invoices requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/sales/invoices');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/sales/invoices returns 200 with the rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/sales/invoices',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it('GET /api/v1/sales/invoices returns 400 on an unknown query field (DTO validation forbidNonWhitelisted)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/sales/invoices?unknownField=1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`GET /api/v1/sales/invoices/${ID_INVOICE} returns 200 with the full invoice json`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: { id_fiscal_invoice: ID_INVOICE } }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/sales/invoices/${ID_INVOICE}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
  });

  it(`GET /api/v1/sales/invoices/${ID_INVOICE} returns 400 when the invoice does not exist (P0001)`, async () => {
    const pgError = new Error('La factura seleccionada no existe.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'GET',
      `/api/v1/sales/invoices/${ID_INVOICE}`,
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it(`POST /api/v1/sales/invoices/${ID_INVOICE}/void returns 400 when reason is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/sales/invoices/${ID_INVOICE}/void`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/sales/invoices/${ID_INVOICE}/void returns 200 on success, taking idVoidedBy from the JWT (not the body)`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Factura anulada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/sales/invoices/${ID_INVOICE}/void`,
      { reason: 'Error en el monto' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT sales.ps_void_invoice($1, $2, $3) AS result',
      [ID_INVOICE, 'Error en el monto', 'u-1'],
    );
  });

  it(`POST /api/v1/sales/invoices/${ID_INVOICE}/void returns 400 (not 401) when the invoice is already voided (P0001)`, async () => {
    const pgError = new Error('La factura no existe o ya está anulada.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/sales/invoices/${ID_INVOICE}/void`,
      { reason: 'Error en el monto' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'La factura no existe o ya está anulada.',
    });
  });

  it(`POST /api/v1/sales/invoices/${ID_INVOICE}/fiscal-notes returns 400 when noteType is invalid (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/sales/invoices/${ID_INVOICE}/fiscal-notes`,
      { noteType: 'INVALID', amount: 50, reason: 'Devolución parcial' },
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/sales/invoices/${ID_INVOICE}/fiscal-notes returns 200 on success, taking idUser from the JWT (not the body)`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ o_id_fiscal_note: ID_NOTE, o_note_number: '000-001-02-00000001' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/sales/invoices/${ID_INVOICE}/fiscal-notes`,
      { noteType: 'NOTA_CREDITO', amount: 50, reason: 'Devolución parcial' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM sales.ps_create_fiscal_note($1, $2, $3, $4, $5)',
      [ID_INVOICE, 'NOTA_CREDITO', 50, 'Devolución parcial', 'u-1'],
    );
  });

  it(`POST /api/v1/sales/invoices/${ID_INVOICE}/fiscal-notes returns 400 (not 401) when there is no active CAI (P0001)`, async () => {
    const pgError = new Error('No hay autorización fiscal vigente para NOTA_CREDITO.') as Error & {
      code?: string;
    };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/sales/invoices/${ID_INVOICE}/fiscal-notes`,
      { noteType: 'NOTA_CREDITO', amount: 50, reason: 'Devolución parcial' },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it(`POST /api/v1/sales/invoices/fiscal-notes/${ID_NOTE}/void returns 400 when reason is missing (DTO validation)`, async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/sales/invoices/fiscal-notes/${ID_NOTE}/void`,
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it(`POST /api/v1/sales/invoices/fiscal-notes/${ID_NOTE}/void returns 200 on success (no actor param forwarded)`, async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Nota anulada correctamente.' }]);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/sales/invoices/fiscal-notes/${ID_NOTE}/void`,
      { reason: 'Emitida por error' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT sales.ps_void_fiscal_note($1, $2) AS result',
      [ID_NOTE, 'Emitida por error'],
    );
  });

  it(`POST /api/v1/sales/invoices/fiscal-notes/${ID_NOTE}/void returns 400 (not 401) when the note is already voided (P0001)`, async () => {
    const pgError = new Error('La nota no existe o ya está anulada.') as Error & { code?: string };
    pgError.code = 'P0001';
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(pgError);

    const res = await requestWithHeaders(
      server,
      'POST',
      `/api/v1/sales/invoices/fiscal-notes/${ID_NOTE}/void`,
      { reason: 'Emitida por error' },
      authHeader(),
    );

    expect(res.status).toBe(400);
  });
});
