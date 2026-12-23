import multer, { FileFilterCallback } from 'multer';
import { Request } from 'express';

/**
 * Reusable single-file upload middleware factory for future image-upload
 * routes (first consumer: PR-5 company logo; next expected consumer:
 * product images).
 *
 * Deliberately uses `multer.memoryStorage()` — NOT `diskStorage` — because
 * the raw client buffer must never be persisted verbatim. The caller is
 * expected to re-encode the buffer (e.g. via `sharp`) before writing
 * anything to disk. This also means the uploaded file never touches the
 * filesystem under a client-influenced name, closing the path-traversal /
 * unsanitized-filename risk at the source: multer only ever hands the
 * service layer an in-memory `Buffer`, it has no filename to pick.
 *
 * Mimetype allowlist is enforced here (reject before the buffer is fully
 * buffered further than necessary) — `image/svg+xml` is intentionally
 * excluded: SVG is XML and can carry embedded `<script>`/XSS payloads, so
 * "any image" is not an acceptable allowlist for this project.
 */
export interface UploadOptions {
  maxSizeMb: number;
  allowedMimeTypes: string[];
}

export function uploadSingle(fieldName: string, options: UploadOptions) {
  const { maxSizeMb, allowedMimeTypes } = options;

  const fileFilter = (
    _req: Request,
    file: Express.Multer.File,
    callback: FileFilterCallback,
  ): void => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      callback(
        new Error(
          `Tipo de archivo no permitido: ${file.mimetype}. Tipos permitidos: ${allowedMimeTypes.join(', ')}.`,
        ),
      );
      return;
    }
    callback(null, true);
  };

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSizeMb * 1024 * 1024 },
    fileFilter,
  });

  return upload.single(fieldName);
}
