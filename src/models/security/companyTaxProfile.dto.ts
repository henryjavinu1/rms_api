import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

/**
 * PR-5 COMPANY TAX PROFILE. Maps `security.ps_upsert_company_tax_profile`
 * from design #568 (verbatim signature confirmed against
 * database/functions/01_security.sql lines 904-935):
 * `ps_upsert_company_tax_profile(p_legal_name text, p_rtn text,
 * p_commercial_name text DEFAULT NULL, p_fiscal_address text DEFAULT NULL,
 * p_phone text DEFAULT NULL, p_mobile_phone text DEFAULT NULL,
 * p_email text DEFAULT NULL, p_email_secondary text DEFAULT NULL)`.
 *
 * `legalName`/`rtn` are required (the SQL function itself raises P0001
 * when either is NULL/blank) — enforcing it here too gives a faster 400
 * without a round-trip to Postgres, and the SQL-side check remains the
 * authoritative guard regardless.
 */
export class UpsertCompanyTaxProfileDto {
  @IsString()
  @MinLength(1)
  legalName!: string;

  @IsString()
  @MinLength(1)
  rtn!: string;

  @IsOptional()
  @IsString()
  commercialName?: string;

  @IsOptional()
  @IsString()
  fiscalAddress?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  mobilePhone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsEmail()
  emailSecondary?: string;
}
