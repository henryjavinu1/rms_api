import { ArrayUnique, IsArray, IsBoolean, IsIn, IsOptional, IsString, Matches } from 'class-validator';

/**
 * PR-3 ROLES. Maps the 5 `security.*` role functions from design #568.
 * `fn_get_permissions_catalog` (module query-param) is also delivered in
 * this PR per the design's PR-3 inventory note ("permissions catalog
 * already in PR-2" refers to the catalogs mount point, not the function
 * itself — `fn_get_permissions_catalog` has no route yet before this PR;
 * verified: catalogs.routes.ts explicitly defers it to PR-3).
 */

/**
 * Query-param filters for `security.fn_get_permissions_catalog`. Bound via
 * validateQueryDto against req.query — GET /permissions-catalog has no body.
 */
export class GetPermissionsCatalogDto {
  @IsOptional()
  @IsString()
  module?: string;
}

/**
 * Query-param filters for `security.fn_get_roles_filters`. Bound via
 * validateQueryDto against req.query — GET / has no body.
 *
 * Same string-shaped coercion convention as `GetUsersFiltersDto`: no
 * `@Type()` (this repo has no `reflect-metadata`), numeric/boolean-like
 * strings validated here and coerced in the service layer.
 */
export class GetRolesFiltersDto {
  @IsOptional()
  @IsString()
  roleName?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  state?: 'true' | 'false';

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  limit?: string;

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  page?: string;
}

/** Maps `security.ps_create_role(p_role_code,p_role_name,p_description,p_permission_codes text[])`. */
export class CreateRoleDto {
  @IsString()
  roleCode!: string;

  @IsString()
  roleName!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissionCodes?: string[];
}

/** Maps `security.ps_update_role(p_id_role,p_role_name,p_description,p_state,p_permission_codes text[])`. */
export class UpdateRoleDto {
  @IsOptional()
  @IsString()
  roleName?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  state?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissionCodes?: string[];
}
