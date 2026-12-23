import { query } from '@/helpers/db.helper';
import { CreateTaxRateDto, GetTaxRatesFiltersDto, UpdateTaxRateDto } from '@/models/security/taxRates.dto';

/** Row shape returned by `security.fn_get_tax_rate_by_id` (RETURNS TABLE). */
export interface FnGetTaxRateByIdRow {
  id_tax_rate: string;
  name: string;
  tax_type: string;
  calc_type: string;
  percentage: string | null;
  fixed_amount: string | null;
  fiscal_code: string | null;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** Row shape returned by `security.fn_get_tax_rates_filters` (RETURNS TABLE). */
export interface FnGetTaxRatesFiltersRow {
  id_tax_rate: string;
  name: string;
  tax_type: string;
  calc_type: string;
  percentage: string | null;
  fixed_amount: string | null;
  is_default: boolean;
  is_active: boolean;
  total_count: string;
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

export async function getTaxRateById(idTaxRate: string): Promise<FnGetTaxRateByIdRow> {
  const rows = await query<FnGetTaxRateByIdRow>(
    'SELECT * FROM security.fn_get_tax_rate_by_id($1)',
    [idTaxRate],
  );
  return rows[0];
}

export async function getTaxRatesFilters(
  dto: GetTaxRatesFiltersDto,
): Promise<FnGetTaxRatesFiltersRow[]> {
  return query<FnGetTaxRatesFiltersRow>(
    'SELECT * FROM security.fn_get_tax_rates_filters($1, $2, $3, $4, $5)',
    [
      dto.name ?? null,
      dto.taxType ?? null,
      toNullableBoolean(dto.isActive),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_create_tax_rate` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createTaxRate(dto: CreateTaxRateDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT security.ps_create_tax_rate($1, $2, $3, $4, $5, $6, $7, $8) AS result',
    [
      dto.name,
      dto.taxType,
      dto.calcType,
      dto.percentage ?? null,
      dto.fixedAmount ?? null,
      dto.fiscalCode ?? null,
      dto.isDefault ?? null,
      dto.isActive ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_update_tax_rate` RETURNS scalar text — read via `rows[0].result`. */
export async function updateTaxRate(idTaxRate: string, dto: UpdateTaxRateDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT security.ps_update_tax_rate($1, $2, $3, $4, $5, $6, $7, $8, $9) AS result',
    [
      idTaxRate,
      dto.name ?? null,
      dto.taxType ?? null,
      dto.calcType ?? null,
      dto.percentage ?? null,
      dto.fixedAmount ?? null,
      dto.fiscalCode ?? null,
      dto.isDefault ?? null,
      dto.isActive ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_tax_rate` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteTaxRate(idTaxRate: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT security.ps_delete_tax_rate($1) AS result',
    [idTaxRate],
  );
  return rows[0].result;
}
