import { Router } from 'express';
import {
  add,
  list,
  remove,
  setPrimary,
} from '@/controllers/inventory/productImages.controller';
import { uploadSingle } from '@/middlewares/upload.middleware';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import { AddProductImageDto } from '@/models/inventory/productImages.dto';
import {
  ALLOWED_PRODUCT_IMAGE_MIME_TYPES,
  PRODUCT_IMAGE_MAX_SIZE_MB,
} from '@/services/inventory/productImages.service';

/**
 * `mergeParams: true` is required — this router is mounted nested under
 * `/inventory/products/:idProduct/images` (see products.routes.ts), and
 * without it `req.params.idProduct` from the parent route would NOT be
 * visible here (Express does not forward parent params to a child router
 * by default).
 */
const router = Router({ mergeParams: true });

/**
 * `uploadSingle('image', ...)` rejects disallowed mimetypes / oversized
 * files by calling `next(err)` with a plain Error (no `statusCode`) —
 * `errorHandler` defaults unset `statusCode` to 400, same convention as
 * security-module PR-5's `uploadLogo`.
 */
const uploadProductImage = uploadSingle('image', {
  maxSizeMb: PRODUCT_IMAGE_MAX_SIZE_MB,
  allowedMimeTypes: [...ALLOWED_PRODUCT_IMAGE_MIME_TYPES],
});

router.get('/', list);
router.post('/', uploadProductImage, validateDto(AddProductImageDto), add);
router.patch('/:idImage/primary', setPrimary);
router.delete('/:idImage', remove);

export default router;
