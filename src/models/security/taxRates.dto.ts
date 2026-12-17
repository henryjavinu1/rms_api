import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

/**
 * PR-6 TAX RATES. Maps the 5 `security.*` tax-rate functions from design
 * #568 (verbatim signatures confirmed against
 * database/functions/01_security.sql lines 982-1114).
 */

/** Allowed values for `tax_type` enforced by `ps_create_tax_rate`/`ps_update_tax_rate`. */
const TAX_TYPES = ['ISV_GENERAL', 'ISV_SELECTIVO', 'EXENTO', 'EXONERADO'] as const;

/** Allowed values for `calc_type` enforced by `ps_create_tax_rate`/`ps_update_tax_rate`. */
const CALC_TYPES = ['PERCENTAGE', 'FIXED'] as const;

/**
 * Query-param filters for `security.fn_get_tax_rates_filters`. Bound via
 * validateQueryDto against req.query — GET / has no body. Same
 * string-shaped coercion convention as `GetRolesFiltersDto`/`GetEmployeesFiltersDto`:
 * no `@Type()` (this repo has no `reflect-metadata`), numeric/boolean-like
 * strings validated here and coerced in the service layer.
 */
export class GetTaxRatesFiltersDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(TAX_TYPES)
  taxType?: (typeof TAX_TYPES)[number];

  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: 'true' | 'false';

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  limit?: string;

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  page?: string;
}

/**
 * Maps `security.ps_create_tax_rate(p_name,p_tax_type,p_calc_type,
 * p_percentage,p_fixed_amount,p_fiscal_code,p_is_default,p_is_active)`.
 * SQL-side already validates percentage in [0,100] and fixed_amount >= 0
 * depending on calc_type; mirrored here for a faster 400 without a
 * round-trip to Postgres.
 */
export class CreateTaxRateDto {
  @IsString()
  name!: string;

  @IsIn(TAX_TYPES)
  taxType!: (typeof TAX_TYPES)[number];

  @IsIn(CALC_TYPES)
  calcType!: (typeof CALC_TYPES)[number];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  percentage?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  fixedAmount?: number;

  @IsOptional()
  @IsString()
  fiscalCode?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/**
 * Maps `security.ps_update_tax_rate(p_id_tax_rate,p_name,p_tax_type,
 * p_calc_type,p_percentage,p_fixed_amount,p_fiscal_code,p_is_default,
 * p_is_active)`. All fields optional (partial update).
 */
export class UpdateTaxRateDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(TAX_TYPES)
  taxType?: (typeof TAX_TYPES)[number];

  @IsOptional()
  @IsIn(CALC_TYPES)
  calcType?: (typeof CALC_TYPES)[number];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  percentage?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  fixedAmount?: number;

  @IsOptional()
  @IsString()
  fiscalCode?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
