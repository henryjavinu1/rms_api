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

// Route-level integration tests must never actually re-encode an image or
// write to disk — `saveProductImageFile` (sharp + fs writes) is mocked at
// the service boundary; everything below it (multer mimetype allowlist +
// size cap) runs for real against an in-memory buffer. Same pattern as
// tests/routes/security/companyTaxProfile.routes.test.ts.
vi.mock('@/services/inventory/productImages.service', async () => {
  const actual = await vi.importActual<
    typeof import('@/services/inventory/productImages.service')
  >('@/services/inventory/productImages.service');
  return {
    ...actual,
    saveProductImageFile: vi.fn().mockResolvedValue('/uploads/products/p-1/mocked-uuid.png'),
  };
});

import { query } from '@/helpers/db.helper';
import { Server } from '@/index';
import * as productImagesService from '@/services/inventory/productImages.service';
import { request } from '../../helpers/httpRequest';

const mockedQuery = vi.mocked(query);
const mockedSaveFile = vi.mocked(productImagesService.saveProductImageFile);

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
 * extra dependency (no `form-data` package) — mirrors the convention
 * already established in tests/routes/security/companyTaxProfile.routes.test.ts.
 */
function buildMultipartBody(
  fieldName: string,
  fileName: string,
  mimeType: string,
  fileBuffer: Buffer,
  extraFields?: Record<string, string>,
): { body: Buffer; contentType: string } {
  const boundary = `----rmsTestBoundary${Date.now()}`;
  const parts: Buffer[] = [];

  for (const [key, value] of Object.entries(extraFields ?? {})) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="${key}"\r\n\r\n` +
          `${value}\r\n`,
      ),
    );
  }

  parts.push(
    Buffer.from(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\n` +
        `Content-Type: ${mimeType}\r\n\r\n`,
    ),
  );
  parts.push(fileBuffer);
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));

  return {
    body: Buffer.concat(parts),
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

describe('Inventory product-images routes — JWT-protected + nested param + upload', () => {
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

  it('GET /api/v1/inventory/products/:idProduct/images requires a Bearer token', async () => {
    const res = await request(server, 'GET', '/api/v1/inventory/products/p-1/images');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('GET /api/v1/inventory/products/:idProduct/images returns 200 with the rows for that product', async () => {
    const rows = [{ id: 'img-1', image_url: '/uploads/products/p-1/a.png', is_primary: true }];
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce(rows);

    const res = await requestJson(
      server,
      'GET',
      '/api/v1/inventory/products/p-1/images',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual(rows);
    expect(mockedQuery).toHaveBeenLastCalledWith(
      'SELECT * FROM inventory.fn_get_product_images($1)',
      ['p-1'],
    );
  });

  it('POST /api/v1/inventory/products/:idProduct/images requires a Bearer token', async () => {
    const multipart = buildMultipartBody(
      'image',
      'photo.png',
      'image/png',
      Buffer.from('fake-png-bytes'),
    );
    const res = await requestMultipart(
      server,
      '/api/v1/inventory/products/p-1/images',
      multipart,
      {},
    );

    expect(res.status).toBe(401);
    expect(mockedSaveFile).not.toHaveBeenCalled();
  });

  it('POST /api/v1/inventory/products/:idProduct/images rejects a disallowed mimetype (e.g. SVG) with 400', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const multipart = buildMultipartBody(
      'image',
      'photo.svg',
      'image/svg+xml',
      Buffer.from('<svg onload="alert(1)"></svg>'),
    );
    const res = await requestMultipart(
      server,
      '/api/v1/inventory/products/p-1/images',
      multipart,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedSaveFile).not.toHaveBeenCalled();
  });

  it('POST /api/v1/inventory/products/:idProduct/images rejects a file over the 5MB cap with 400', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }]);

    const oversizedBuffer = Buffer.alloc(6 * 1024 * 1024, 1); // 6MB > 5MB limit
    const multipart = buildMultipartBody('image', 'photo.png', 'image/png', oversizedBuffer);
    const res = await requestMultipart(
      server,
      '/api/v1/inventory/products/p-1/images',
      multipart,
      authHeader(),
    );

    expect(res.status).toBe(400);
    expect(mockedSaveFile).not.toHaveBeenCalled();
  });

  it('POST /api/v1/inventory/products/:idProduct/images accepts an allowed mimetype under the size cap and persists the returned URL for that idProduct', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'img-1' }]);

    const multipart = buildMultipartBody(
      'image',
      'photo.png',
      'image/png',
      Buffer.from('fake-png-bytes'),
    );
    const res = await requestMultipart(
      server,
      '/api/v1/inventory/products/p-1/images',
      multipart,
      authHeader(),
    );

    expect(res.status).toBe(200);
    expect(mockedSaveFile).toHaveBeenCalledWith('p-1', expect.any(Buffer), 'image/png');
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({
      id: 'img-1',
      image_url: '/uploads/products/p-1/mocked-uuid.png',
      is_primary: false,
    });
  });

  it('POST /api/v1/inventory/products/:idProduct/images responds 400 when the product does not exist (P0001)', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockRejectedValueOnce(Object.assign(new Error('El producto seleccionado no existe.'), {
        code: 'P0001',
      }));

    const multipart = buildMultipartBody(
      'image',
      'photo.png',
      'image/png',
      Buffer.from('fake-png-bytes'),
    );
    const res = await requestMultipart(
      server,
      '/api/v1/inventory/products/missing-product/images',
      multipart,
      authHeader(),
    );

    expect(res.status).toBe(400);
  });

  it('PATCH /api/v1/inventory/products/:idProduct/images/:idImage/primary returns 200 with the confirmation message', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Imagen principal actualizada.' }]);

    const res = await requestJson(
      server,
      'PATCH',
      '/api/v1/inventory/products/p-1/images/img-1/primary',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ message: 'Imagen principal actualizada.' });
    expect(mockedQuery).toHaveBeenLastCalledWith(
      'SELECT inventory.ps_set_primary_product_image($1) AS result',
      ['img-1'],
    );
  });

  it('PATCH /api/v1/inventory/products/:idProduct/images/:idImage/primary requires a Bearer token', async () => {
    const res = await request(
      server,
      'PATCH',
      '/api/v1/inventory/products/p-1/images/img-1/primary',
    );

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('DELETE /api/v1/inventory/products/:idProduct/images/:idImage returns 200 with the confirmation message', async () => {
    mockedQuery
      .mockResolvedValueOnce([{ o_is_valid: true, o_permissions: [] }])
      .mockResolvedValueOnce([{ result: 'Imagen eliminada correctamente.' }]);

    const res = await requestJson(
      server,
      'DELETE',
      '/api/v1/inventory/products/p-1/images/img-1',
      undefined,
      authHeader(),
    );

    expect(res.status).toBe(200);
    const body = res.body as { success: boolean; data: unknown };
    expect(body.data).toEqual({ message: 'Imagen eliminada correctamente.' });
    expect(mockedQuery).toHaveBeenLastCalledWith(
      'SELECT inventory.ps_delete_product_image($1) AS result',
      ['img-1'],
    );
  });

  it('DELETE /api/v1/inventory/products/:idProduct/images/:idImage requires a Bearer token', async () => {
    const res = await request(server, 'DELETE', '/api/v1/inventory/products/p-1/images/img-1');

    expect(res.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });
});
