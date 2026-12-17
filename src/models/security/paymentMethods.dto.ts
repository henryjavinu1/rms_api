import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

/**
 * PR-6 PAYMENT METHODS. Maps the 5 `security.*` payment-method functions
 * from design #568 (verbatim signatures confirmed against
 * database/functions/01_security.sql lines 1120-1192).
 */

/**
 * Query-param filters for `security.fn_get_payment_methods`. Bound via
 * validateQueryDto against req.query — GET / has no body. SQL default is
 * `p_is_active boolean DEFAULT true`; left optional here so the service
 * layer can forward `null` and let Postgres apply its own default.
 */
export class GetPaymentMethodsFiltersDto {
  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: 'true' | 'false';
}

/** Maps `security.ps_create_payment_method(p_name,p_description,p_is_active)`. */
export class CreatePaymentMethodDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/**
 * Maps `security.ps_update_payment_method(p_id_payment_method,p_name,
 * p_description,p_is_active)`. All fields optional (partial update).
 */
export class UpdatePaymentMethodDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
