import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Matches } from 'class-validator';

/**
 * PR-4 EMPLOYEES/POSITIONS. Maps the `security.*` employee/position
 * functions from design #568 (verbatim signatures confirmed against
 * database/functions/01_security.sql lines 676-876).
 */

/**
 * Query-param filters for `security.fn_get_employees_filters`. Bound via
 * validateQueryDto against req.query — GET / has no body. Same
 * string-shaped coercion convention as `GetUsersFiltersDto`/`GetRolesFiltersDto`:
 * no `@Type()` (this repo has no `reflect-metadata`), numeric/boolean-like
 * strings validated here and coerced in the service layer.
 */
export class GetEmployeesFiltersDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  dni?: string;

  @IsOptional()
  @IsUUID()
  idBranch?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  activeStatus?: 'true' | 'false';

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  limit?: string;

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  page?: string;
}

/**
 * Maps `security.ps_create_employee(p_id_branch,p_dni,p_first_name,
 * p_second_name,p_first_surname,p_second_surname,p_address,p_email,
 * p_phone,p_id_position,p_active_status)`.
 */
export class CreateEmployeeDto {
  @IsUUID()
  idBranch!: string;

  @IsString()
  dni!: string;

  @IsString()
  firstName!: string;

  @IsOptional()
  @IsString()
  secondName?: string;

  @IsString()
  firstSurname!: string;

  @IsOptional()
  @IsString()
  secondSurname?: string;

  @IsString()
  address!: string;

  @IsString()
  email!: string;

  @IsString()
  phone!: string;

  @IsOptional()
  @IsUUID()
  idPosition?: string;

  @IsOptional()
  @IsBoolean()
  activeStatus?: boolean;
}

/**
 * Maps `security.ps_update_employee(p_id_employee,p_id_branch,p_dni,
 * p_first_name,p_second_name,p_first_surname,p_second_surname,p_address,
 * p_email,p_phone,p_id_position)`. All fields optional (partial update).
 */
export class UpdateEmployeeDto {
  @IsOptional()
  @IsUUID()
  idBranch?: string;

  @IsOptional()
  @IsString()
  dni?: string;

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
  address?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsUUID()
  idPosition?: string;
}

/** Maps `security.ps_toggle_employee_status(p_id_employee,p_active_status)`. */
export class ToggleEmployeeStatusDto {
  @IsBoolean()
  activeStatus!: boolean;
}
