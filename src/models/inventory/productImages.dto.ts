import { IsIn, IsOptional } from 'class-validator';

/**
 * PRODUCT IMAGES. Maps the 4 `inventory.*_product_image*` functions from
 * `database/functions/03_inventory.sql` (lines 616-667) — inventory-module,
 * phase 4/9 of the rms_api plan, fifth PR (05-product-images):
 * `fn_get_product_images(p_id_product)`, `ps_add_product_image(p_id_product,
 * p_image_url, p_is_primary DEFAULT false)`, `ps_set_primary_product_image
 * (p_id_image)`, `ps_delete_product_image(p_id_image)`.
 *
 * Same upload pattern as security-module PR-5 company logo (design #568,
 * summary #587): `ps_add_product_image` receives only the already-persisted
 * URL string — the multipart file itself is handled by
 * `uploadSingle()` (multer, memoryStorage) + `saveProductImageFile` (sharp
 * re-encode + fs write) in the service layer, never by the SQL function.
 *
 * `isPrimary` is the only body field accepted alongside the uploaded file.
 * `multipart/form-data` text fields always arrive as raw strings via
 * `req.body` (multer never coerces them) — same string-boolean convention
 * already used for query filters (`GetProductsFiltersDto.showInMenu`/
 * `isActive`): `@IsIn(['true', 'false'])`, coercion to a real boolean done
 * in the service layer. Optional; defaults to `false` same as the SQL
 * function's own `DEFAULT false`.
 */
export class AddProductImageDto {
  @IsOptional()
  @IsIn(['true', 'false'])
  isPrimary?: 'true' | 'false';
}
