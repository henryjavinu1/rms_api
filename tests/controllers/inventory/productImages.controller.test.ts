import { NextFunction, Request, Response } from 'express';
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

// The controller delegates file re-encode + disk write to
// `saveProductImageFile` — mocked here so this suite stays a pure
// controller unit test (no sharp processing, no real filesystem write).
// Same pattern as tests/controllers/security/companyTaxProfile.controller.test.ts.
vi.mock('@/services/inventory/productImages.service', async () => {
  const actual = await vi.importActual<
    typeof import('@/services/inventory/productImages.service')
  >('@/services/inventory/productImages.service');
  return {
    ...actual,
    getProductImages: vi.fn(),
    addProductImage: vi.fn(),
    setPrimaryProductImage: vi.fn(),
    deleteProductImage: vi.fn(),
    saveProductImageFile: vi.fn(),
  };
});

import {
  add,
  list,
  remove,
  setPrimary,
} from '@/controllers/inventory/productImages.controller';
import * as productImagesService from '@/services/inventory/productImages.service';

const mockedGetImages = vi.mocked(productImagesService.getProductImages);
const mockedAddImage = vi.mocked(productImagesService.addProductImage);
const mockedSetPrimary = vi.mocked(productImagesService.setPrimaryProductImage);
const mockedDeleteImage = vi.mocked(productImagesService.deleteProductImage);
const mockedSaveFile = vi.mocked(productImagesService.saveProductImageFile);

interface PgError extends Error {
  code?: string;
}

function makePgError(message: string, code = 'P0001'): PgError {
  const err = new Error(message) as PgError;
  err.code = code;
  return err;
}

function makeReq(opts: {
  params?: Record<string, string>;
  body?: unknown;
  file?: Express.Multer.File;
}): Request {
  return { params: opts.params ?? {}, body: opts.body ?? {}, file: opts.file } as unknown as Request;
}

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe('productImages.controller list', () => {
  afterEach(() => {
    mockedGetImages.mockReset();
  });

  it('responds 200 with fn_get_product_images rows for the given idProduct', async () => {
    const rows = [{ id: 'img-1', image_url: '/uploads/products/p-1/a.png', is_primary: true }];
    mockedGetImages.mockResolvedValueOnce(rows);

    const req = makeReq({ params: { idProduct: 'p-1' } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(mockedGetImages).toHaveBeenCalledWith('p-1');
    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: rows });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedGetImages.mockRejectedValueOnce(unexpected);

    const req = makeReq({ params: { idProduct: 'p-1' } });
    const res = makeRes();
    const next = vi.fn();

    await list(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('productImages.controller add', () => {
  afterEach(() => {
    mockedSaveFile.mockReset();
    mockedAddImage.mockReset();
  });

  it('responds 400 when no file was attached (req.file is undefined)', async () => {
    const req = makeReq({ params: { idProduct: 'p-1' } });
    const res = makeRes();
    const next = vi.fn();

    await add(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockedSaveFile).not.toHaveBeenCalled();
    expect(mockedAddImage).not.toHaveBeenCalled();
  });

  it('re-encodes via saveProductImageFile then persists the returned URL via ps_add_product_image', async () => {
    const fakeFile = {
      buffer: Buffer.from('fake-image-bytes'),
      mimetype: 'image/png',
    } as Express.Multer.File;
    mockedSaveFile.mockResolvedValueOnce('/uploads/products/p-1/generated-uuid.png');
    mockedAddImage.mockResolvedValueOnce('img-1');

    const req = makeReq({ params: { idProduct: 'p-1' }, file: fakeFile, body: {} });
    const res = makeRes();
    const next = vi.fn();

    await add(req, res, next as NextFunction);

    expect(mockedSaveFile).toHaveBeenCalledWith('p-1', fakeFile.buffer, 'image/png');
    expect(mockedAddImage).toHaveBeenCalledWith(
      'p-1',
      '/uploads/products/p-1/generated-uuid.png',
      false,
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: {
        id: 'img-1',
        image_url: '/uploads/products/p-1/generated-uuid.png',
        is_primary: false,
      },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('coerces the string isPrimary="true" body field into a real boolean before calling the service', async () => {
    const fakeFile = {
      buffer: Buffer.from('fake-image-bytes'),
      mimetype: 'image/jpeg',
    } as Express.Multer.File;
    mockedSaveFile.mockResolvedValueOnce('/uploads/products/p-1/generated-uuid.jpg');
    mockedAddImage.mockResolvedValueOnce('img-2');

    const req = makeReq({
      params: { idProduct: 'p-1' },
      file: fakeFile,
      body: { isPrimary: 'true' },
    });
    const res = makeRes();
    const next = vi.fn();

    await add(req, res, next as NextFunction);

    expect(mockedAddImage).toHaveBeenCalledWith(
      'p-1',
      '/uploads/products/p-1/generated-uuid.jpg',
      true,
    );
  });

  it('responds 400 when the product does not exist or is deleted (P0001)', async () => {
    const fakeFile = {
      buffer: Buffer.from('fake-image-bytes'),
      mimetype: 'image/webp',
    } as Express.Multer.File;
    mockedSaveFile.mockResolvedValueOnce('/uploads/products/p-1/generated-uuid.webp');
    mockedAddImage.mockRejectedValueOnce(makePgError('El producto seleccionado no existe.'));

    const req = makeReq({ params: { idProduct: 'p-1' }, file: fakeFile, body: {} });
    const res = makeRes();
    const next = vi.fn();

    await add(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('productImages.controller setPrimary', () => {
  afterEach(() => {
    mockedSetPrimary.mockReset();
  });

  it('responds 200 with the confirmation message on success', async () => {
    mockedSetPrimary.mockResolvedValueOnce('Imagen principal actualizada.');

    const req = makeReq({ params: { idImage: 'img-1' } });
    const res = makeRes();
    const next = vi.fn();

    await setPrimary(req, res, next as NextFunction);

    expect(mockedSetPrimary).toHaveBeenCalledWith('img-1');
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Imagen principal actualizada.' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the image does not exist (P0001)', async () => {
    mockedSetPrimary.mockRejectedValueOnce(makePgError('La imagen no existe.'));

    const req = makeReq({ params: { idImage: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await setPrimary(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('productImages.controller remove', () => {
  afterEach(() => {
    mockedDeleteImage.mockReset();
  });

  it('responds 200 with the confirmation message on success', async () => {
    mockedDeleteImage.mockResolvedValueOnce('Imagen eliminada correctamente.');

    const req = makeReq({ params: { idImage: 'img-1' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(mockedDeleteImage).toHaveBeenCalledWith('img-1');
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { message: 'Imagen eliminada correctamente.' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when the image does not exist (P0001)', async () => {
    mockedDeleteImage.mockRejectedValueOnce(makePgError('La imagen no existe.'));

    const req = makeReq({ params: { idImage: 'missing' } });
    const res = makeRes();
    const next = vi.fn();

    await remove(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
