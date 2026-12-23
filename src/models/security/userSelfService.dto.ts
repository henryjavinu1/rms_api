import {
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
} from 'class-validator';

/**
 * PR-2b: users self-service (password/pin) + menu access + catalog DTOs.
 * Maps the remaining 7 `security.*` functions from design #568 not covered
 * by PR-2a (core CRUD). `fn_get_menu_catalog()` takes no params — no DTO.
 */

/** Maps `security.ps_change_own_password(p_id_user, p_current_password, p_new_password)`. */
export class ChangeOwnPasswordDto {
  @IsString()
  @MinLength(1)
  currentPassword!: string;

  @IsString()
  @MinLength(6)
  newPassword!: string;
}

/**
 * Maps `security.ps_reset_user_password(p_id_user, p_new_password DEFAULT NULL)`.
 * `newPassword` is optional — when omitted the SQL function generates a
 * random temp password and returns it in `o_temp_password`.
 */
export class ResetUserPasswordDto {
  @IsOptional()
  @IsString()
  @MinLength(6)
  newPassword?: string;
}

/**
 * Maps `security.ps_set_user_pin(p_id_user, p_pin_code)`.
 * SQL also enforces numeric 4-6 digits via CHECK/RAISE EXCEPTION — this
 * DTO validation is a client-side fast-fail, not a substitute for it.
 */
export class SetUserPinDto {
  @IsString()
  @Matches(/^[0-9]{4,6}$/, { message: 'pinCode must be 4 to 6 numeric digits.' })
  pinCode!: string;
}

/** Maps `security.ps_save_user_menu_access(p_id_user, p_menu_module_ids uuid[])`. */
export class SaveUserMenuAccessDto {
  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  menuModuleIds!: string[];
}
