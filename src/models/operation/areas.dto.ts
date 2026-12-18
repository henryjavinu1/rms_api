import { IsBoolean, IsInt, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * AREAS. Maps the 4 `operation.*` functions from
 * `database/functions/05_operation.sql` (lines 16-61) — operation-module,
 * phase 6/9 of the rms_api plan, PR 1/5 (areas + tables).
 */

/** Maps `fn_get_areas(p_id_branch, p_is_active DEFAULT NULL)`. */
export class GetAreasFiltersDto {
  @IsUUID()
  idBranch!: string;

  @IsOptional()
  @IsString()
  isActive?: string;
}

/** Maps `ps_create_area(p_id_branch, p_name, p_display_order DEFAULT 0)`. */
export class CreateAreaDto {
  @IsUUID()
  idBranch!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsInt()
  displayOrder?: number;
}

/**
 * Maps `ps_update_area(p_id_area, p_name DEFAULT NULL, p_display_order
 * DEFAULT NULL, p_is_active DEFAULT NULL)`. `p_id_area` travels via the
 * route param, not here.
 */
export class UpdateAreaDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsInt()
  displayOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
