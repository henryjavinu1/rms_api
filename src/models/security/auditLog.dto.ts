import { IsDateString, IsOptional, IsString, IsUUID, Matches } from 'class-validator';

/**
 * PR-8 AUDIT LOG (last PR of the security module, design #568). Maps the
 * single public function `security.fn_get_audit_log_filters` (verbatim
 * signature confirmed against database/functions/01_security.sql lines
 * 1379-1406). Read-only module: no create/update/delete DTOs — `ps_log_audit`
 * is internal (no route), called by future business functions that touch
 * sensitive actions (voids, discounts, forced closures, reopenings, price
 * changes).
 */

/**
 * Query-param filters for `fn_get_audit_log_filters`. Bound via
 * validateQueryDto against req.query — GET / has no body. Same
 * string-shaped coercion convention as `GetFiscalAuthorizationsFiltersDto`/
 * `GetTaxRatesFiltersDto`: no `@Type()` (this repo has no
 * `reflect-metadata`), numeric strings validated here and coerced in the
 * service layer.
 */
export class GetAuditLogFiltersDto {
  @IsOptional()
  @IsString()
  entity?: string;

  @IsOptional()
  @IsUUID()
  idUser?: string;

  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  limit?: string;

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  page?: string;
}
