import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { query } from '@/helpers/db.helper';

/** Row shape returned by `inventory.fn_get_product_images` (RETURNS TABLE). */
export interface FnGetProductImagesRow {
  id: string;
  image_url: string;
  is_primary: boolean;
}

interface QueryRow<T> {
  result: T;
}

/** `fn_get_product_images` RETURNS TABLE — read via `rows` directly. */
export async function getProductImages(idProduct: string): Promise<FnGetProductImagesRow[]> {
  return query<FnGetProductImagesRow>(
    'SELECT * FROM inventory.fn_get_product_images($1)',
    [idProduct],
  );
}

/** `ps_add_product_image` RETURNS scalar uuid — read via `rows[0].result`. */
export async function addProductImage(
  idProduct: string,
  imageUrl: string,
  isPrimary: boolean,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_add_product_image($1, $2, $3) AS result',
    [idProduct, imageUrl, isPrimary],
  );
  return rows[0].result;
}

/** `ps_set_primary_product_image` RETURNS scalar text — read via `rows[0].result`. */
export async function setPrimaryProductImage(idImage: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_set_primary_product_image($1) AS result',
    [idImage],
  );
  return rows[0].result;
}

/** `ps_delete_product_image` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteProductImage(idImage: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_product_image($1) AS result',
    [idImage],
  );
  return rows[0].result;
}

// ---------------------------------------------------------------------
// Image file storage — isolated from the db.helper.query calls above.
// Same pattern as security-module PR-5 `saveCompanyLogoFile`
// (src/services/security/companyTaxProfile.service.ts): re-encode via
// sharp under a server-generated filename, never the raw client buffer
// or the client-supplied filename.
// ---------------------------------------------------------------------

/**
 * Allowlisted mimetypes for product image uploads. `image/svg+xml` is
 * deliberately excluded — SVG is XML and can embed `<script>`/XSS
 * payloads, so "any image" is not an acceptable allowlist here (same
 * exclusion rationale as the company logo upload).
 */
export const ALLOWED_PRODUCT_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/**
 * 5MB cap — more generous than the 2MB company-logo cap, since product
 * photography (menu/catalog use) reasonably needs higher resolution than a
 * single company logo. Still bounded: sharp re-encodes everything below,
 * so this only caps the upload transfer + decode cost, not the final
 * on-disk size.
 */
export const PRODUCT_IMAGE_MAX_SIZE_MB = 5;

const UPLOADS_BASE_DIR = path.join(__dirname, '..', '..', 'public', 'uploads', 'products');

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
 * Re-encodes the uploaded buffer with `sharp` (resize to a bounded product
 * photo dimension + re-encode to the same format family) and writes it to
 * `src/public/uploads/products/<id_product>/<uuid>.<ext>` — one folder per
 * product, same per-entity folder criterion already used by SmartPOS Cloud
 * for product uploads — under a server-generated filename. The original
 * client filename is never read or used for the disk path, eliminating
 * path-traversal / unsanitized-filename risk. Re-encoding (not a raw
 * buffer copy) also strips embedded metadata and neutralizes polyglot-file
 * payloads that rely on bytes surviving untouched after the declared image
 * header.
 *
 * `idProduct` here is only ever a UUID validated upstream by `@IsUUID()`
 * on the route param — never used to build the path from arbitrary client
 * input.
 *
 * Returns a relative URL (`/uploads/products/<id_product>/<file>`), never
 * an absolute filesystem path — the caller persists this URL via
 * `ps_add_product_image`.
 */
export async function saveProductImageFile(
  idProduct: string,
  buffer: Buffer,
  mimeType: string,
): Promise<string> {
  const extension = extensionForMimeType(mimeType);
  const fileName = `${randomUUID()}.${extension}`;
  const productDir = path.join(UPLOADS_BASE_DIR, idProduct);
  const filePath = path.join(productDir, fileName);

  const pipeline = sharp(buffer).resize({
    width: 1024,
    height: 1024,
    fit: 'inside',
    withoutEnlargement: true,
  });

  const reencoded =
    extension === 'jpg'
      ? await pipeline.jpeg({ quality: 85 }).toBuffer()
      : extension === 'webp'
        ? await pipeline.webp({ quality: 85 }).toBuffer()
        : await pipeline.png().toBuffer();

  await mkdir(productDir, { recursive: true });
  await writeFile(filePath, reencoded);

  return `/uploads/products/${idProduct}/${fileName}`;
}
