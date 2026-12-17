import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { AddProductImageDto } from '@/models/inventory/productImages.dto';
import * as productImagesService from '@/services/inventory/productImages.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed across inventory PR-01..04 (#592-595): P0001 is a
 * business-rule validation failure here (product not found/deleted,
 * image not found), mapped to 400 — never 401 (auth-only).
 */
const BUSINESS_RULE_ERROR_CODE = 'P0001';

function handleError(err: unknown, res: Response, next: NextFunction): void {
  const pgError = err as PgError;
  if (pgError.code === BUSINESS_RULE_ERROR_CODE) {
    res.status(400).json(fail(pgError.message || 'Solicitud inválida.', 400));
    return;
  }
  next(err);
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await productImagesService.getProductImages(req.params.idProduct);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * Upload flow: `uploadSingle()` (multer, memoryStorage) has already run as
 * route middleware and populated `req.file.buffer` — the raw client buffer
 * never touched disk. Mimetype allowlist + size cap are already enforced
 * by multer's `fileFilter`/`limits` before this handler runs. Here:
 * re-encode via sharp + write under a server-generated filename
 * (`saveProductImageFile`), THEN persist the resulting relative URL via
 * `ps_add_product_image` — the SQL function only ever receives a URL
 * string, never the binary. Same two-step pattern as security-module
 * PR-5's `setLogo`.
 */
export async function add(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.file) {
      res.status(400).json(fail('Debe adjuntar un archivo de imagen.', 400));
      return;
    }

    const idProduct = req.params.idProduct;
    const dto = req.body as AddProductImageDto;
    const isPrimary = dto.isPrimary === 'true';

    const imageUrl = await productImagesService.saveProductImageFile(
      idProduct,
      req.file.buffer,
      req.file.mimetype,
    );
    const idImage = await productImagesService.addProductImage(idProduct, imageUrl, isPrimary);
    res.json(ok({ id: idImage, image_url: imageUrl, is_primary: isPrimary }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function setPrimary(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const message = await productImagesService.setPrimaryProductImage(req.params.idImage);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const message = await productImagesService.deleteProductImage(req.params.idImage);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}
