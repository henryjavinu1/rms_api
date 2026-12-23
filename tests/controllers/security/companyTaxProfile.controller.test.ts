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
// `saveCompanyLogoFile` — mocked here so this suite stays a pure
// controller unit test (no sharp processing, no real filesystem write).
vi.mock('@/services/security/companyTaxProfile.service', async () => {
  const actual = await vi.importActual<
    typeof import('@/services/security/companyTaxProfile.service')
  >('@/services/security/companyTaxProfile.service');
  return {
    ...actual,
    getCompanyTaxProfile: vi.fn(),
    upsertCompanyTaxProfile: vi.fn(),
    setCompanyLogo: vi.fn(),
    clearCompanyLogo: vi.fn(),
    saveCompanyLogoFile: vi.fn(),
  };
});

import {
  clearLogo,
  getProfile,
  setLogo,
  upsertProfile,
} from '@/controllers/security/companyTaxProfile.controller';
import * as companyTaxProfileService from '@/services/security/companyTaxProfile.service';

const mockedGetProfile = vi.mocked(companyTaxProfileService.getCompanyTaxProfile);
const mockedUpsert = vi.mocked(companyTaxProfileService.upsertCompanyTaxProfile);
const mockedSetLogo = vi.mocked(companyTaxProfileService.setCompanyLogo);
const mockedClearLogo = vi.mocked(companyTaxProfileService.clearCompanyLogo);
const mockedSaveFile = vi.mocked(companyTaxProfileService.saveCompanyLogoFile);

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
  return { params: opts.params ?? {}, body: opts.body, file: opts.file } as unknown as Request;
}

function makeRes(): Response {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe('companyTaxProfile.controller getProfile', () => {
  afterEach(() => {
    mockedGetProfile.mockReset();
  });

  it('responds 200 with the fn_get_company_tax_profile JSON payload', async () => {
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
    mockedGetProfile.mockResolvedValueOnce(profile);

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await getProfile(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({ success: true, status: 200, data: profile });
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards non-P0001 errors to next()', async () => {
    const unexpected = new Error('connection refused');
    mockedGetProfile.mockRejectedValueOnce(unexpected);

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await getProfile(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith(unexpected);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('companyTaxProfile.controller upsertProfile', () => {
  afterEach(() => {
    mockedUpsert.mockReset();
  });

  it('responds 200 with {id_company_tax_profile} on success', async () => {
    mockedUpsert.mockResolvedValueOnce('c-1');

    const req = makeReq({
      body: { legalName: 'Restaurante ACME S.A.', rtn: '08011999123456' },
    });
    const res = makeRes();
    const next = vi.fn();

    await upsertProfile(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { id_company_tax_profile: 'c-1' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 (not 401) when legal_name is missing (P0001)', async () => {
    mockedUpsert.mockRejectedValueOnce(makePgError('La razón social es obligatoria.'));

    const req = makeReq({ body: { legalName: '', rtn: '08011999123456' } });
    const res = makeRes();
    const next = vi.fn();

    await upsertProfile(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      status: 400,
      data: null,
      message: 'La razón social es obligatoria.',
    });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('companyTaxProfile.controller setLogo', () => {
  afterEach(() => {
    mockedSaveFile.mockReset();
    mockedSetLogo.mockReset();
  });

  it('responds 400 when no file was attached (req.file is undefined)', async () => {
    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await setLogo(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockedSaveFile).not.toHaveBeenCalled();
    expect(mockedSetLogo).not.toHaveBeenCalled();
  });

  it('re-encodes via saveCompanyLogoFile then persists the returned URL via ps_set_company_logo', async () => {
    const fakeFile = {
      buffer: Buffer.from('fake-image-bytes'),
      mimetype: 'image/png',
    } as Express.Multer.File;
    mockedSaveFile.mockResolvedValueOnce('/uploads/company/generated-uuid.png');
    mockedSetLogo.mockResolvedValueOnce({
      o_id_company_tax_profile: 'c-1',
      o_logo_url: '/uploads/company/generated-uuid.png',
    });

    const req = makeReq({ file: fakeFile });
    const res = makeRes();
    const next = vi.fn();

    await setLogo(req, res, next as NextFunction);

    expect(mockedSaveFile).toHaveBeenCalledWith(fakeFile.buffer, 'image/png');
    expect(mockedSetLogo).toHaveBeenCalledWith('/uploads/company/generated-uuid.png');
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_company_tax_profile: 'c-1', o_logo_url: '/uploads/company/generated-uuid.png' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when no company tax profile is registered yet (P0001)', async () => {
    const fakeFile = {
      buffer: Buffer.from('fake-image-bytes'),
      mimetype: 'image/jpeg',
    } as Express.Multer.File;
    mockedSaveFile.mockResolvedValueOnce('/uploads/company/generated-uuid.jpg');
    mockedSetLogo.mockRejectedValueOnce(
      makePgError('No hay datos fiscales de la empresa registrados.'),
    );

    const req = makeReq({ file: fakeFile });
    const res = makeRes();
    const next = vi.fn();

    await setLogo(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('companyTaxProfile.controller clearLogo', () => {
  afterEach(() => {
    mockedClearLogo.mockReset();
  });

  it('responds 200 with {o_id_company_tax_profile, o_previous_logo_url}', async () => {
    mockedClearLogo.mockResolvedValueOnce({
      o_id_company_tax_profile: 'c-1',
      o_previous_logo_url: '/uploads/company/old.png',
    });

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await clearLogo(req, res, next as NextFunction);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      status: 200,
      data: { o_id_company_tax_profile: 'c-1', o_previous_logo_url: '/uploads/company/old.png' },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('responds 400 when no company tax profile is registered yet (P0001)', async () => {
    mockedClearLogo.mockRejectedValueOnce(
      makePgError('No hay datos fiscales de la empresa registrados.'),
    );

    const req = makeReq({});
    const res = makeRes();
    const next = vi.fn();

    await clearLogo(req, res, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
