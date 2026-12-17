import { query } from '@/helpers/db.helper';
import {
  CreateProductDto,
  GetProductsFiltersDto,
  UpdateProductDto,
} from '@/models/inventory/products.dto';

/** Shape of the json image entry nested inside `fn_get_product_by_id_full`'s result. */
export interface ProductImageSummary {
  id: string;
  image_url: string;
  is_primary: boolean;
}

/** `inventory.fn_get_product_by_id_full` RETURNS json (single object, not a row set). */
export interface ProductFull {
  id_product: string;
  product_code: string;
  barcode: string | null;
  name: string;
  description: string | null;
  id_category: string;
  category_name: string;
  id_unit: string | null;
  unit_abbr: string | null;
  price: number | null;
  cost: number | null;
  wholesale_price: number | null;
  id_tax_rate: string | null;
  product_type: string;
  id_station: string | null;
  station_name: string | null;
  show_in_menu: boolean;
  is_available: boolean;
  prep_time_minutes: number | null;
  cost_source: string | null;
  manage_batches: boolean;
  is_perishable: boolean;
  is_service: boolean;
  is_active: boolean;
  has_recipe: boolean;
  images: ProductImageSummary[];
}

/** Row shape returned by `inventory.fn_get_products_filters` (RETURNS TABLE). */
export interface FnGetProductsFiltersRow {
  id_product: string;
  product_code: string;
  name: string;
  category_name: string;
  product_type: string;
  price: number | null;
  cost: number | null;
  is_available: boolean;
  is_active: boolean;
  total_count: string;
}

/** Row shape returned by `inventory.ps_toggle_product_status` (RETURNS TABLE). */
export interface FnToggleProductStatusRow {
  o_id_product: string;
  o_is_active: boolean;
}

/** Row shape returned by `inventory.ps_set_product_availability` (RETURNS TABLE). */
export interface FnSetProductAvailabilityRow {
  o_id_product: string;
  o_is_available: boolean;
}

/** Row shape returned by `inventory.ps_delete_product` (RETURNS TABLE). */
export interface FnDeleteProductRow {
  o_id_product: string;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: 'true' | 'false' | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

/** `fn_get_product_by_id_full` RETURNS json (single object) — read via `rows[0].result`. */
export async function getProductByIdFull(idProduct: string): Promise<ProductFull> {
  const rows = await query<QueryRow<ProductFull>>(
    'SELECT inventory.fn_get_product_by_id_full($1) AS result',
    [idProduct],
  );
  return rows[0].result;
}

export async function getProductsFilters(
  dto: GetProductsFiltersDto,
): Promise<FnGetProductsFiltersRow[]> {
  return query<FnGetProductsFiltersRow>(
    'SELECT * FROM inventory.fn_get_products_filters($1, $2, $3, $4, $5, $6, $7, $8, $9)',
    [
      dto.name ?? null,
      dto.productCode ?? null,
      dto.idCategory ?? null,
      dto.productType ?? null,
      dto.idStation ?? null,
      toNullableBoolean(dto.showInMenu),
      toNullableBoolean(dto.isActive),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_create_product` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createProduct(dto: CreateProductDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_product($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) AS result',
    [
      dto.idCategory,
      dto.productCode,
      dto.name,
      dto.description,
      dto.productType,
      dto.idUnit ?? null,
      dto.barcode ?? null,
      dto.price ?? null,
      dto.cost ?? null,
      dto.wholesalePrice ?? null,
      dto.idTaxRate ?? null,
      dto.idStation ?? null,
      dto.showInMenu ?? null,
      dto.prepTimeMinutes ?? null,
      dto.costSource ?? null,
      dto.manageBatches ?? null,
      dto.isPerishable ?? null,
      dto.isService ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_update_product` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateProduct(
  idProduct: string,
  dto: UpdateProductDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_product($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) AS result',
    [
      idProduct,
      dto.idCategory ?? null,
      dto.name ?? null,
      dto.description ?? null,
      dto.price ?? null,
      dto.cost ?? null,
      dto.wholesalePrice ?? null,
      dto.idTaxRate ?? null,
      dto.idStation ?? null,
      dto.showInMenu ?? null,
      dto.prepTimeMinutes ?? null,
      dto.costSource ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_toggle_product_status` RETURNS TABLE — read via `rows[0]` directly. */
export async function toggleProductStatus(
  idProduct: string,
  isActive: boolean,
): Promise<FnToggleProductStatusRow> {
  const rows = await query<FnToggleProductStatusRow>(
    'SELECT * FROM inventory.ps_toggle_product_status($1, $2)',
    [idProduct, isActive],
  );
  return rows[0];
}

/** `ps_set_product_availability` RETURNS TABLE — read via `rows[0]` directly. */
export async function setProductAvailability(
  idProduct: string,
  isAvailable: boolean,
): Promise<FnSetProductAvailabilityRow> {
  const rows = await query<FnSetProductAvailabilityRow>(
    'SELECT * FROM inventory.ps_set_product_availability($1, $2)',
    [idProduct, isAvailable],
  );
  return rows[0];
}

/** `ps_delete_product` RETURNS TABLE — read via `rows[0]` directly. */
export async function deleteProduct(idProduct: string): Promise<FnDeleteProductRow> {
  const rows = await query<FnDeleteProductRow>(
    'SELECT * FROM inventory.ps_delete_product($1)',
    [idProduct],
  );
  return rows[0];
}
