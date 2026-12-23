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

// `saveProductImageFile` must never process a real image or touch the real
// filesystem during tests — sharp's whole fluent chain is mocked, and
// `fs/promises` writes/mkdir are mocked too. Same pattern as
// tests/services/security/companyTaxProfile.service.test.ts. `vi.mock`
// factories are hoisted above imports, so the mock objects themselves must
// be created via `vi.hoisted` to avoid a "Cannot access before
// initialization" TDZ error when the factory closure references them.
const { toBufferMock, sharpChain, sharpMock, mkdirMock, writeFileMock } = vi.hoisted(() => {
  const toBufferMock = vi.fn().mockResolvedValue(Buffer.from('reencoded-bytes'));
  const sharpChain = {
    resize: vi.fn().mockReturnThis(),
    jpeg: vi.fn().mockReturnThis(),
    png: vi.fn().mockReturnThis(),
    webp: vi.fn().mockReturnThis(),
    toBuffer: toBufferMock,
  };
  const sharpMock = vi.fn(() => sharpChain);
  const mkdirMock = vi.fn().mockResolvedValue(undefined);
  const writeFileMock = vi.fn().mockResolvedValue(undefined);
  return { toBufferMock, sharpChain, sharpMock, mkdirMock, writeFileMock };
});

vi.mock('sharp', () => ({
  default: sharpMock,
}));

vi.mock('node:fs/promises', () => ({
  mkdir: mkdirMock,
  writeFile: writeFileMock,
}));

vi.mock('node:crypto', async () => {
  const actual = await vi.importActual<typeof import('node:crypto')>('node:crypto');
  return {
    ...actual,
    randomUUID: vi.fn().mockReturnValue('11111111-1111-4111-8111-111111111111'),
  };
});

import { query } from '@/helpers/db.helper';
import {
  addProductImage,
  deleteProductImage,
  getProductImages,
  saveProductImageFile,
  setPrimaryProductImage,
} from '@/services/inventory/productImages.service';

const mockedQuery = vi.mocked(query);

describe('productImages.service DB-backed functions', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getProductImages reads rows directly from fn_get_product_images', async () => {
    const rows = [{ id: 'img-1', image_url: '/uploads/products/p-1/a.png', is_primary: true }];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getProductImages('p-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_product_images($1)',
      ['p-1'],
    );
    expect(result).toEqual(rows);
  });

  it('addProductImage reads the scalar uuid via rows[0].result', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'img-1' }]);

    const result = await addProductImage('p-1', '/uploads/products/p-1/a.png', true);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_add_product_image($1, $2, $3) AS result',
      ['p-1', '/uploads/products/p-1/a.png', true],
    );
    expect(result).toBe('img-1');
  });

  it('setPrimaryProductImage reads the scalar text via rows[0].result', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Imagen principal actualizada.' }]);

    const result = await setPrimaryProductImage('img-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_set_primary_product_image($1) AS result',
      ['img-1'],
    );
    expect(result).toBe('Imagen principal actualizada.');
  });

  it('deleteProductImage reads the scalar text via rows[0].result', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'Imagen eliminada correctamente.' }]);

    const result = await deleteProductImage('img-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_delete_product_image($1) AS result',
      ['img-1'],
    );
    expect(result).toBe('Imagen eliminada correctamente.');
  });
});

describe('productImages.service saveProductImageFile', () => {
  afterEach(() => {
    sharpMock.mockClear();
    sharpChain.resize.mockClear();
    sharpChain.jpeg.mockClear();
    sharpChain.png.mockClear();
    sharpChain.webp.mockClear();
    toBufferMock.mockClear();
    mkdirMock.mockClear();
    writeFileMock.mockClear();
  });

  it('re-encodes via sharp (never writes the raw buffer) and returns a per-product relative URL', async () => {
    const rawBuffer = Buffer.from('raw-client-bytes');

    const url = await saveProductImageFile('p-1', rawBuffer, 'image/png');

    expect(sharpMock).toHaveBeenCalledWith(rawBuffer);
    expect(sharpChain.resize).toHaveBeenCalledWith(
      expect.objectContaining({ width: 1024, height: 1024, fit: 'inside' }),
    );
    expect(sharpChain.png).toHaveBeenCalled();
    expect(mkdirMock).toHaveBeenCalledWith(
      expect.stringContaining(`products${require('node:path').sep}p-1`),
      { recursive: true },
    );
    // The buffer written to disk is the re-encoded sharp output, NEVER
    // the raw client buffer passed in.
    expect(writeFileMock).toHaveBeenCalledWith(
      expect.any(String),
      Buffer.from('reencoded-bytes'),
    );
    expect(url).toBe('/uploads/products/p-1/11111111-1111-4111-8111-111111111111.png');
  });

  it('derives the extension from the real mimetype, not from any client-supplied name', async () => {
    const url = await saveProductImageFile('p-1', Buffer.from('x'), 'image/jpeg');

    expect(sharpChain.jpeg).toHaveBeenCalledWith({ quality: 85 });
    expect(url).toBe('/uploads/products/p-1/11111111-1111-4111-8111-111111111111.jpg');
  });

  it('rejects an unsupported mimetype before touching sharp or the filesystem', async () => {
    await expect(
      saveProductImageFile('p-1', Buffer.from('x'), 'image/gif'),
    ).rejects.toThrow(/no soportado/i);

    expect(sharpMock).not.toHaveBeenCalled();
    expect(writeFileMock).not.toHaveBeenCalled();
  });

  it('scopes the stored file under a per-product folder, never a flat shared directory', async () => {
    const url = await saveProductImageFile('p-2', Buffer.from('x'), 'image/webp');

    expect(url).toMatch(/^\/uploads\/products\/p-2\/[0-9a-f-]+\.webp$/);
    expect(sharpChain.webp).toHaveBeenCalledWith({ quality: 85 });
  });
});
