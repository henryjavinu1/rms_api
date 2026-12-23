import { IsBoolean, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * CUSTOMERS core [RMS 11.3: "Consumidor Final" sin cliente, RTN válido
 * para factura]. Maps 7 `customers.*` functions from
 * `database/functions/04_customers.sql` (lines 63-222) — customers-module,
 * phase 5/9 of the rms_api plan, PR A (types + core).
 *
 * `fn_get_customer_by_id_full` and `fn_get_customer_by_phone` are
 * read-only lookups keyed only by a path param — no DTO needed.
 */

/**
 * Query-param filters for `customers.fn_get_customers_filters(p_name
 * DEFAULT NULL, p_rtn_dni DEFAULT NULL, p_phone DEFAULT NULL,
 * p_active_status DEFAULT NULL, p_limit DEFAULT 20, p_page DEFAULT 1)`.
 */
export class GetCustomersFiltersDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  rtnDni?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  activeStatus?: string;

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  page?: string;
}

/**
 * Maps `customers.ps_create_customer(p_first_name, p_first_surname,
 * p_phone, p_address, p_second_name DEFAULT NULL, p_second_surname
 * DEFAULT NULL, p_email DEFAULT NULL, p_rtn_dni DEFAULT NULL,
 * p_id_type_customer DEFAULT NULL, p_observations DEFAULT NULL,
 * p_active_status DEFAULT true)`.
 */
export class CreateCustomerDto {
  @IsString()
  firstName!: string;

  @IsString()
  firstSurname!: string;

  @IsString()
  phone!: string;

  @IsString()
  address!: string;

  @IsOptional()
  @IsString()
  secondName?: string;

  @IsOptional()
  @IsString()
  secondSurname?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  rtnDni?: string;

  @IsOptional()
  @IsUUID()
  idTypeCustomer?: string;

  @IsOptional()
  @IsString()
  observations?: string;

  @IsOptional()
  @IsBoolean()
  activeStatus?: boolean;
}

/**
 * Maps `customers.ps_update_customer(p_id_customer, p_first_name DEFAULT
 * NULL, p_second_name DEFAULT NULL, p_first_surname DEFAULT NULL,
 * p_second_surname DEFAULT NULL, p_phone DEFAULT NULL, p_address DEFAULT
 * NULL, p_email DEFAULT NULL, p_rtn_dni DEFAULT NULL, p_id_type_customer
 * DEFAULT NULL, p_observations DEFAULT NULL)`. `p_id_customer` travels
 * via the route param, not here.
 */
export class UpdateCustomerDto {
  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  secondName?: string;

  @IsOptional()
  @IsString()
  firstSurname?: string;

  @IsOptional()
  @IsString()
  secondSurname?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  rtnDni?: string;

  @IsOptional()
  @IsUUID()
  idTypeCustomer?: string;

  @IsOptional()
  @IsString()
  observations?: string;
}

/** Maps `customers.ps_toggle_customer_status(p_id_customer, p_active_status)`. */
export class ToggleCustomerStatusDto {
  @IsBoolean()
  activeStatus!: boolean;
}
