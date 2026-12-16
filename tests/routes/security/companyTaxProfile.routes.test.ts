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

// Route-level integration tests must never actually re-encode an image
// or write to disk — `saveCompanyLogoFile` (sharp + fs writes) is
// mocked at the service boundary; everything below it (multer mimetype
// allowlist + size cap) runs for real against an in-memory buffer.
vi.mock('@/services/security/companyTaxProfile.service', async () => {
  const actual = await vi.importActual<
    typeof import('@/services/security/companyTaxProfile.service')
  >('@/services/security/companyTaxProfile.service');
  return {
    ...actual,
    saveCompanyLogoFile: vi.fn().mockResolvedValue('/uploads/company/mocked-uuid.png'),
  };
});

import { query } from '@/helpers/db.helper';
import { Server } from '@/index';
import * as companyTaxProfileService from '@/services/security/companyTaxProfile.service';
import { request } from '../../helpers/httpRequest';

const mockedQuery = vi.mocked(query);
const mockedSaveFile = vi.mocked(companyTaxProfileService.saveCompanyLogoFile);

function authHeader(): Record<string, string> {
  const token = jwt.sign(
    { idUser: 'u-1', nickName: 'henry', idRole: 'r-1' },
    process.env.JWT_SECRET as string,
    { expiresIn: '1h' },
  );
  return { Authorization: `Bearer ${token}` };
}

function requestJson(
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

/**
 * Builds a raw `multipart/form-data` body for a single file field, no
 * extra dependency (no `form-data` package) — mirrors the "built-in
 * Node http is enough" convention already established in
 * tests/helpers/httpRequest.ts.
 */
function buildMultipartBody(
  fieldName: string,
  fileName: string,
  mimeType: string,
  fileBuffer: Buffer,
): { body: Buffer; contentType: string } {
  const boundary = `----rmsTestBoundary${Date.now()}`;
  const head = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);

  return {
    body: Buffer.concat([head, fileBuffer, tail]),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

function requestMultipart(
  server: http.Server,
  path: string,
  multipart: { body: Buffer; contentType: string },
  headers: Record<string, string>,
): Promise<{ status: number; body: unknown }> {
  return new Promise((resolve, reject) => {
    const address = server.address();
    if (address === null || typeof address === 'string') {
      reject(new Error('Server is not listening on a network port'));
      return;
    }

    const req = http.request(
      {
        host: '127.0.0.1',
        port: address.port,
        path,
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': multipart.contentType,
          'Content-Length': multipart.body.length,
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
    req.write(multipart.body);
    req.end();
  });
}

describe('Security company-tax-profile routes — JWT-protected + validation + upload', () => {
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
    mockedSaveFile.mockClear();
  });

  it('GET /api/v1/security/company-tax-profile requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/security/company-tax-profile');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/security/company-tax-profile returns 200 with the profile when authenticated', async () => {
    const profile = {
      id_company_tax_profile: 'c-1',
      legal_name: 'Restaurante ACME S.A.',
      rtn: '08011999123456',
      commercial_name: null,
      fiscal_address: null,
      phone: null,
      mobile_phone: null,
      email: null,
      email_secondary: null,
      logo_url: null,
    };
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: profile }]);

    const res = await requestJson(
      server,
      'GET',
      '/api/v1/security/company-tax-profile',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(profile);
  });

  it('PUT /api/v1/security/company-tax-profile returns 400 when legalName/rtn are missing', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const res = await requestJson(
      server,
      'PUT',
      '/api/v1/security/company-tax-profile',
      {},
      authHeader(),
    );

    expect(res.status).toBe(400);
    // Only the validarJwt auth-status call happened — DTO validation
    // blocked the request before reaching the controller/service.
    expect(mockedQuery).toHaveBeenCalledTimes(1);
  });

  it('PUT /api/v1/security/company-tax-profile returns 200 with the upserted id on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'c-1' }]);

    const res = await requestJson(
      server,
      'PUT',
      '/api/v1/security/company-tax-profile',
      { legalName: 'Restaurante ACME S.A.', rtn: '08011999123456' },
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ id_company_tax_profile: 'c-1' });
  });

  it('POST /api/v1/security/company-tax-profile/logo requires a Bearer token', async () => {
    const multipart = buildMultipartBody(
      'logo',
      'logo.png',
      'image/png',
      Buffer.from('fake-png-bytes'),
    );
    const res = await requestMultipart(
      server,
      '/api/v1/security/company-tax-profile/logo',
      multipart,
      {},
    );

    expect(res.status).toBe(401);
    expect(mockedSaveFile).not.toHaveBeenCalled();
  });

  it('POST /api/v1/security/company-tax-profile/logo rejects a disallowed mimetype (e.g. SVG) with 400', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const multipart = buildMultipartBody(
      'logo',
      'logo.svg',
      'image/svg+xml',
      Buffer.from('<svg onload="alert(1)"></svg>'),
    );
    const res = await requestMultipart(
      server,
      '/api/v1/security/company-tax-profile/logo',
      multipart,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedSaveFile).not.toHaveBeenCalled();
  });

  it('POST /api/v1/security/company-tax-profile/logo rejects a file over the 2MB cap with 400', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const oversizedBuffer = Buffer.alloc(3 * 1024 * 1024, 1); // 3MB > 2MB limit
    const multipart = buildMultipartBody('logo', 'logo.png', 'image/png', oversizedBuffer);
    const res = await requestMultipart(
      server,
      '/api/v1/security/company-tax-profile/logo',
      multipart,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedSaveFile).not.toHaveBeenCalled();
  });

  it('POST /api/v1/security/company-tax-profile/logo accepts an allowed mimetype under the size cap and persists the returned URL', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { o_id_company_tax_profile: 'c-1', o_logo_url: '/uploads/company/mocked-uuid.png' },
      ]);

    const multipart = buildMultipartBody(
      'logo',
      'logo.png',
      'image/png',
      Buffer.from('fake-png-bytes'),
    );
    const res = await requestMultipart(
      server,
      '/api/v1/security/company-tax-profile/logo',
      multipart,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedSaveFile).toHaveBeenCalledWith(expect.any(Buffer), 'image/png');
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({
      o_id_company_tax_profile: 'c-1',
      o_logo_url: '/uploads/company/mocked-uuid.png',
    });
  });

  it('DELETE /api/v1/security/company-tax-profile/logo returns 200 with the previous url on success', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([
        { o_id_company_tax_profile: 'c-1', o_previous_logo_url: '/uploads/company/old.png' },
      ]);

    const res = await requestJson(
      server,
      'DELETE',
      '/api/v1/security/company-tax-profile/logo',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({
      o_id_company_tax_profile: 'c-1',
      o_previous_logo_url: '/uploads/company/old.png',
    });
  });

  it('DELETE /api/v1/security/company-tax-profile/logo requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/security/company-tax-profile/logo');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
