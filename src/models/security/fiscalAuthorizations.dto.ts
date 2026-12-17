import { IsBoolean, IsDateString, IsIn, IsOptional, IsString, IsUUID, Matches } from 'class-validator';

/**
 * PR-7 FISCAL DOCUMENT AUTHORIZATIONS (CAI). Maps the 5
 * `security.*` fiscal-authorization functions from design #568
 * (verbatim signatures confirmed against
 * database/functions/01_security.sql lines 1198-1353).
 */

/** Allowed values for `document_type`, enforced by `ps_create_fiscal_authorization`. */
const DOCUMENT_TYPES = ['FACTURA', 'NOTA_CREDITO', 'NOTA_DEBITO'] as const;

/**
 * Query-param filters for `security.fn_get_fiscal_authorizations_filters`.
 * Bound via validateQueryDto against req.query — GET / has no body. Same
 * string-shaped coercion convention as `GetTaxRatesFiltersDto`/
 * `GetPaymentMethodsFiltersDto`: no `@Type()` (this repo has no
 * `reflect-metadata`), numeric/boolean-like strings validated here and
 * coerced in the service layer.
 */
export class GetFiscalAuthorizationsFiltersDto {
  @IsOptional()
  @IsUUID()
  idBranch?: string;

  @IsOptional()
  @IsIn(DOCUMENT_TYPES)
  documentType?: (typeof DOCUMENT_TYPES)[number];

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
 * Maps `security.ps_create_fiscal_authorization(p_id_branch,p_cai,
 * p_establishment_number,p_emission_point,p_register_number,
 * p_range_start,p_range_end,p_authorization_date,p_expiration_date,
 * p_is_active,p_notes,p_document_type)`. SQL-side already validates
 * range/date ordering and document_type; mirrored here only for
 * type/presence (not business rules) for a faster 400 without a
 * round-trip to Postgres — range/date ordering stays SQL-only per
 * design #568.
 */
export class CreateFiscalAuthorizationDto {
  @IsUUID()
  idBranch!: string;

  @IsString()
  cai!: string;

  @IsString()
  establishmentNumber!: string;

  @IsString()
  emissionPoint!: string;

  @IsString()
  registerNumber!: string;

  @IsString()
  rangeStart!: string;

  @IsString()
  rangeEnd!: string;

  @IsDateString()
  authorizationDate!: string;

  @IsDateString()
  expirationDate!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsIn(DOCUMENT_TYPES)
  documentType?: (typeof DOCUMENT_TYPES)[number];
}

/**
 * Maps `security.ps_update_fiscal_authorization(p_id_fiscal_authorization,
 * p_id_branch,p_cai,p_establishment_number,p_emission_point,
 * p_register_number,p_range_start,p_range_end,p_authorization_date,
 * p_expiration_date,p_is_active,p_notes)`. All fields optional (partial
 * update). No `documentType` field — the SQL function has no
 * `p_document_type` parameter for update.
 */
export class UpdateFiscalAuthorizationDto {
  @IsOptional()
  @IsUUID()
  idBranch?: string;

  @IsOptional()
  @IsString()
  cai?: string;

  @IsOptional()
  @IsString()
  establishmentNumber?: string;

  @IsOptional()
  @IsString()
  emissionPoint?: string;

  @IsOptional()
  @IsString()
  registerNumber?: string;

  @IsOptional()
  @IsString()
  rangeStart?: string;

  @IsOptional()
  @IsString()
  rangeEnd?: string;

  @IsOptional()
  @IsDateString()
  authorizationDate?: string;

  @IsOptional()
  @IsDateString()
  expirationDate?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  notes?: string;
}
