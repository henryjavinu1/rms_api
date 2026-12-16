import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Matches } from 'class-validator';

type BooleanLike = 'true' | 'false';

/**
 * Query-param filters for `security.fn_get_users_filters`. Bound via
 * validateQueryDto against req.query (not req.body) — GET / has no body.
 *
 * Express query params always arrive as strings, and this project does
 * not depend on `reflect-metadata` (required by class-transformer's
 * `@Type()` decorator for implicit string->number/boolean coercion), so
 * `isActive`/`limit`/`page` are validated here as numeric/boolean-shaped
 * strings and coerced in the service layer right before the DB call.
 */
export class GetUsersFiltersDto {
  @IsOptional()
  @IsString()
  nickName?: string;

  @IsOptional()
  @IsUUID()
  idRole?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: BooleanLike;

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  limit?: string;

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  page?: string;
}

/** Maps `security.ps_create_user(p_id_employee,p_id_role,p_nick_name,p_password,p_is_active)`. */
export class CreateUserDto {
  @IsUUID()
  idEmployee!: string;

  @IsUUID()
  idRole!: string;

  @IsOptional()
  @IsString()
  nickName?: string;

  @IsOptional()
  @IsString()
  password?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/** Maps `security.ps_update_user(p_id_user,p_id_role,p_is_active)`. */
export class UpdateUserDto {
  @IsOptional()
  @IsUUID()
  idRole?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/** Maps `security.ps_toggle_user_status(p_id_user,p_is_active)`. */
export class ToggleUserStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

/** Maps `security.ps_set_user_state(p_id_user,p_state)`. */
export class SetUserStateDto {
  @IsIn(['ACTIVO', 'INACTIVO', 'BLOQUEADO'])
  state!: string;
}
