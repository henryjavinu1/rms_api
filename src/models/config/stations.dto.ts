import { IsBoolean, IsIn, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * STATIONS. Maps the 5 `config.*` station functions from
 * `database/functions/02_config.sql` (lines 104-187) — config-module,
 * phase 3/9 of the rms_api plan.
 */

/**
 * Query-param filters for `config.fn_get_stations_filters`. Bound via
 * validateQueryDto against req.query — GET / has no body.
 */
export class GetStationsFiltersDto {
  @IsOptional()
  @IsUUID()
  idBranch?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: 'true' | 'false';

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  page?: string;
}

/**
 * Maps `config.ps_create_station(p_id_branch,p_name,
 * p_has_screen DEFAULT true,p_id_printer DEFAULT NULL)`.
 */
export class CreateStationDto {
  @IsUUID()
  idBranch!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsBoolean()
  hasScreen?: boolean;

  @IsOptional()
  @IsUUID()
  idPrinter?: string;
}

/**
 * Maps `config.ps_update_station(p_id_station,p_name,p_has_screen,
 * p_id_printer,p_is_active)`. All fields optional (partial update).
 */
export class UpdateStationDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsBoolean()
  hasScreen?: boolean;

  @IsOptional()
  @IsUUID()
  idPrinter?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
