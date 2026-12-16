import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { query } from '@/helpers/db.helper';
import { UpsertCompanyTaxProfileDto } from '@/models/security/companyTaxProfile.dto';

/** JSON shape returned by `security.fn_get_company_tax_profile` (RETURNS json). */
export interface FnGetCompanyTaxProfileResult {
  id_company_tax_profile: string;
  legal_name: string;
  rtn: string;
  commercial_name: string | null;
  fiscal_address: string | null;
  phone: string | null;
  mobile_phone: string | null;
  email: string | null;
  email_secondary: string | null;
  logo_url: string | null;
}

export interface PsSetCompanyLogoRow {
  o_id_company_tax_profile: string;
  o_logo_url: string;
}

export interface PsClearCompanyLogoRow {
  o_id_company_tax_profile: string;
  o_previous_logo_url: string | null;
}

interface QueryRow<T> {
  result: T;
}

export async function getCompanyTaxProfile(): Promise<FnGetCompanyTaxProfileResult | null> {
  const rows = await query<QueryRow<FnGetCompanyTaxProfileResult | null>>(
    'SELECT security.fn_get_company_tax_profile() AS result',
    [],
  );
  return rows[0].result;
}

/**
 * `ps_upsert_company_tax_profile` returns a scalar `uuid` (not a row set,
 * not json) — per design #568's SELECT-shape decision this uses the
 * `SELECT fn(...) AS result` form and reads `rows[0].result` directly.
 */
export async function upsertCompanyTaxProfile(
  dto: UpsertCompanyTaxProfileDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT security.ps_upsert_company_tax_profile($1, $2, $3, $4, $5, $6, $7, $8) AS result',
    [
      dto.legalName,
      dto.rtn,
      dto.commercialName ?? null,
      dto.fiscalAddress ?? null,
      dto.phone ?? null,
      dto.mobilePhone ?? null,
      dto.email ?? null,
      dto.emailSecondary ?? null,
    ],
  );
  return rows[0].result;
}

export async function setCompanyLogo(logoUrl: string): Promise<PsSetCompanyLogoRow> {
  const rows = await query<PsSetCompanyLogoRow>(
    'SELECT * FROM security.ps_set_company_logo($1)',
    [logoUrl],
  );
  return rows[0];
}

export async function clearCompanyLogo(): Promise<PsClearCompanyLogoRow> {
  const rows = await query<PsClearCompanyLogoRow>(
    'SELECT * FROM security.ps_clear_company_logo()',
    [],
  );
  return rows[0];
}

// ---------------------------------------------------------------------
// Logo file storage — isolated from the db.helper.query calls above.
// ---------------------------------------------------------------------

/**
 * Allowlisted mimetypes for the company logo upload. `image/svg+xml` is
 * deliberately excluded — SVG is XML and can embed `<script>`/XSS
 * payloads, so "any image" is not an acceptable allowlist here.
 */
export const ALLOWED_LOGO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const LOGO_MAX_SIZE_MB = 2;

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'public', 'uploads', 'company');

/** Derives the on-disk extension from the real (sniffed) mimetype — NEVER
 * from the client-supplied original filename or its extension. */
function extensionForMimeType(mimeType: string): string {
  switch (mimeType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    default:
      throw new Error(`Tipo de archivo no soportado: ${mimeType}.`);
  }
}

/**
 * Re-encodes the uploaded buffer with `sharp` (resize to a bounded logo
 * dimension + re-encode to the same format family) and writes it to
 * `src/public/uploads/company/<uuid>.<ext>` under a server-generated
 * filename — the original client filename is never read or used for the
 * disk path, eliminating path-traversal / unsanitized-filename risk.
 * Re-encoding (not a raw buffer copy) also strips embedded metadata and
 * neutralizes polyglot-file payloads that rely on bytes surviving
 * untouched after the declared image header.
 *
 * Returns a relative URL (`/uploads/company/<file>`), never an absolute
 * filesystem path — the caller persists this URL via
 * `ps_set_company_logo`.
 */
export async function saveCompanyLogoFile(
  buffer: Buffer,
  mimeType: string,
): Promise<string> {
  const extension = extensionForMimeType(mimeType);
  const fileName = `${randomUUID()}.${extension}`;
  const filePath = path.join(UPLOADS_DIR, fileName);

  const pipeline = sharp(buffer).resize({
    width: 512,
    height: 512,
    fit: 'inside',
    withoutEnlargement: true,
  });

  const reencoded =
    extension === 'jpg'
      ? await pipeline.jpeg({ quality: 85 }).toBuffer()
      : extension === 'webp'
        ? await pipeline.webp({ quality: 85 }).toBuffer()
        : await pipeline.png().toBuffer();

  await mkdir(UPLOADS_DIR, { recursive: true });
  await writeFile(filePath, reencoded);

  return `/uploads/company/${fileName}`;
}
