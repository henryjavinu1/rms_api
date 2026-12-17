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

/** Same `requestWithHeaders` convention already established in fiscalAuthorizations.routes.test.ts. */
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

describe('Security audit-log routes — JWT-protected + validation', () => {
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

  it('GET /api/v1/security/audit-log requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/security/audit-log');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/security/audit-log returns 200 with filtered rows when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        {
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
        },
      ]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/audit-log',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown[] };
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/v1/security/audit-log?idUser=... forwards the filter and returns 200 when authenticated', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/audit-log?idUser=11111111-1111-4111-8111-111111111111&limit=5&page=1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedQuery).toHaveBeenNthCalledWith(
      2,
      'SELECT * FROM security.fn_get_audit_log_filters($1, $2, $3, $4, $5, $6)',
      [null, '11111111-1111-4111-8111-111111111111', null, null, 5, 1],
    );
  });

  it('GET /api/v1/security/audit-log?idUser=invalid returns 400 and never queries fn_get_audit_log_filters', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestWithHeaders(
      server,
      'GET',
      '/api/v1/security/audit-log?idUser=not-a-uuid',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(400);
    // only the validarJwt auth-status call happened, DTO validation
    // blocked before reaching the controller/service.
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });
});
