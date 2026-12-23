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

// `saveCompanyLogoFile` must never process a real image or touch the real
// filesystem during tests — sharp's whole fluent chain is mocked, and
// `fs/promises` writes/mkdir are mocked too. `vi.mock` factories are
// hoisted above imports, so the mock objects themselves must be created
// via `vi.hoisted` to avoid a "Cannot access before initialization" TDZ
// error when the factory closure references them.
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

import { saveCompanyLogoFile } from '@/services/security/companyTaxProfile.service';

describe('companyTaxProfile.service saveCompanyLogoFile', () => {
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

  it('re-encodes via sharp (never writes the raw buffer) and returns a relative URL', async () => {
    const rawBuffer = Buffer.from('raw-client-bytes');

    const url = await saveCompanyLogoFile(rawBuffer, 'image/png');

    expect(sharpMock).toHaveBeenCalledWith(rawBuffer);
    expect(sharpChain.resize).toHaveBeenCalledWith(
      expect.objectContaining({ width: 512, height: 512, fit: 'inside' }),
    );
    expect(sharpChain.png).toHaveBeenCalled();
    expect(mkdirMock).toHaveBeenCalledWith(expect.any(String), { recursive: true });
    // The buffer written to disk is the re-encoded sharp output, NEVER
    // the raw client buffer passed in.
    expect(writeFileMock).toHaveBeenCalledWith(
      expect.any(String),
      Buffer.from('reencoded-bytes'),
    );
    expect(url).toBe('/uploads/company/11111111-1111-4111-8111-111111111111.png');
  });

  it('derives the extension from the real mimetype, not from any client-supplied name', async () => {
    const url = await saveCompanyLogoFile(Buffer.from('x'), 'image/jpeg');

    expect(sharpChain.jpeg).toHaveBeenCalledWith({ quality: 85 });
    expect(url).toBe('/uploads/company/11111111-1111-4111-8111-111111111111.jpg');
  });

  it('rejects an unsupported mimetype before touching sharp or the filesystem', async () => {
    await expect(saveCompanyLogoFile(Buffer.from('x'), 'image/gif')).rejects.toThrow(
      /no soportado/i,
    );

    expect(sharpMock).not.toHaveBeenCalled();
    expect(writeFileMock).not.toHaveBeenCalled();
  });

  it('never persists the server-generated filename from client input — only randomUUID-derived names are used', async () => {
    const url = await saveCompanyLogoFile(Buffer.from('x'), 'image/webp');

    expect(url).toMatch(
      /^\/uploads\/company\/[0-9a-f-]+\.webp$/,
    );
    expect(sharpChain.webp).toHaveBeenCalledWith({ quality: 85 });
  });
});
