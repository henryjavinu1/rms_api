import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

/**
 * PRODUCTS. Maps the 7 `inventory.*` product functions from
 * `database/functions/03_inventory.sql` (lines 416-614) — inventory-module,
 * phase 4/9 of the rms_api plan, fourth PR (04-products). Same conventions
 * consolidated during security-module (design #568, summary #587) and
 * reconfirmed in PR-01 branch (#592) / PR-02 units (#593) / PR-03 categories
 * (#594): string-shaped query DTOs (no `@Type()`, no `reflect-metadata` in
 * this repo), coercion done in the service layer.
 *
 * `fn_get_product_images`/`ps_add_product_image` (lines 616+, PRODUCT
 * IMAGES) belong to PR-05 (product-images) and are intentionally out of
 * scope here.
 */

/**
 * Query-param filters for `inventory.fn_get_products_filters(p_name
 * DEFAULT NULL, p_product_code DEFAULT NULL, p_id_category DEFAULT NULL,
 * p_product_type DEFAULT NULL, p_id_station DEFAULT NULL,
 * p_show_in_menu DEFAULT NULL, p_is_active DEFAULT NULL,
 * p_limit DEFAULT 20, p_page DEFAULT 1)`.
 */
export class GetProductsFiltersDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  productCode?: string;

  @IsOptional()
  @IsUUID()
  idCategory?: string;

  @IsOptional()
  @IsString()
  productType?: string;

  @IsOptional()
  @IsUUID()
  idStation?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  showInMenu?: 'true' | 'false';

  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: 'true' | 'false';

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  page?: string;
}

/**
 * Maps `inventory.ps_create_product(p_id_category, p_product_code, p_name,
 * p_description, p_product_type, p_id_unit DEFAULT NULL, p_barcode DEFAULT
 * NULL, p_price DEFAULT NULL, p_cost DEFAULT NULL, p_wholesale_price
 * DEFAULT NULL, p_id_tax_rate DEFAULT NULL, p_id_station DEFAULT NULL,
 * p_show_in_menu DEFAULT true, p_prep_time_minutes DEFAULT NULL,
 * p_cost_source DEFAULT NULL, p_manage_batches DEFAULT false,
 * p_is_perishable DEFAULT false, p_is_service DEFAULT false)`.
 *
 * `idCategory`, `productCode`, `name`, `description` and `productType` are
 * SQL-required (RAISE EXCEPTION on null/blank/invalid) — mirrored here with
 * required decorators for a faster 400 without a round-trip to Postgres.
 * SQL-side business rules intentionally left to Postgres, not duplicated
 * client-side: category must exist/be active; PLATILLO requires a station +
 * cost_source; non-service products require price+cost; product_code/
 * barcode uniqueness.
 */
export class CreateProductDto {
  @IsUUID()
  idCategory!: string;

  @IsString()
  productCode!: string;

  @IsString()
  name!: string;

  @IsString()
  description!: string;

  @IsString()
  productType!: string;

  @IsOptional()
  @IsUUID()
  idUnit?: string;

  @IsOptional()
  @IsString()
  barcode?: string;

  @IsOptional()
  price?: number;

  @IsOptional()
  cost?: number;

  @IsOptional()
  wholesalePrice?: number;

  @IsOptional()
  @IsUUID()
  idTaxRate?: string;

  @IsOptional()
  @IsUUID()
  idStation?: string;

  @IsOptional()
  @IsBoolean()
  showInMenu?: boolean;

  @IsOptional()
  @IsInt()
  prepTimeMinutes?: number;

  @IsOptional()
  @IsString()
  costSource?: string;

  @IsOptional()
  @IsBoolean()
  manageBatches?: boolean;

  @IsOptional()
  @IsBoolean()
  isPerishable?: boolean;

  @IsOptional()
  @IsBoolean()
  isService?: boolean;
}

/**
 * Maps `inventory.ps_update_product(p_id_product, p_id_category DEFAULT
 * NULL, p_name DEFAULT NULL, p_description DEFAULT NULL, p_price DEFAULT
 * NULL, p_cost DEFAULT NULL, p_wholesale_price DEFAULT NULL, p_id_tax_rate
 * DEFAULT NULL, p_id_station DEFAULT NULL, p_show_in_menu DEFAULT NULL,
 * p_prep_time_minutes DEFAULT NULL, p_cost_source DEFAULT NULL)`. All
 * fields optional (partial update, SQL-side COALESCE/NULLIF keeps existing
 * values). Note: `p_id_unit`, `p_barcode`, `p_manage_batches`,
 * `p_is_perishable`, `p_is_service` and `p_product_type` are NOT
 * update-able per this function's actual parameter list — confirmed from
 * the SQL signature, not assumed from `ps_create_product`'s shape.
 */
export class UpdateProductDto {
  @IsOptional()
  @IsUUID()
  idCategory?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  price?: number;

  @IsOptional()
  cost?: number;

  @IsOptional()
  wholesalePrice?: number;

  @IsOptional()
  @IsUUID()
  idTaxRate?: string;

  @IsOptional()
  @IsUUID()
  idStation?: string;

  @IsOptional()
  @IsBoolean()
  showInMenu?: boolean;

  @IsOptional()
  @IsInt()
  prepTimeMinutes?: number;

  @IsOptional()
  @IsString()
  costSource?: string;
}

/** Maps `inventory.ps_toggle_product_status(p_id_product, p_is_active)`. */
export class ToggleProductStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

/**
 * Maps `inventory.ps_set_product_availability(p_id_product, p_is_available)`
 * — [RMS 6.3] temporary "agotado" (out of stock), does not deactivate the
 * product (that's `ToggleProductStatusDto`/`ps_toggle_product_status`).
 */
export class SetProductAvailabilityDto {
  @IsBoolean()
  isAvailable!: boolean;
}
