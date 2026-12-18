import { IsBoolean, IsDateString, IsInt, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * TABLES [RMS Módulo 9, sección 12]. Maps the 8 `operation.*` functions
 * from `database/functions/05_operation.sql` (lines 68-194) —
 * operation-module, phase 6/9 of the rms_api plan, PR 1/5 (areas +
 * tables).
 */

/**
 * Maps `fn_get_tables_floor(p_id_branch, p_id_area DEFAULT NULL, p_status
 * DEFAULT NULL, p_id_waiter DEFAULT NULL)`.
 */
export class GetTablesFloorFiltersDto {
  @IsUUID()
  idBranch!: string;

  @IsOptional()
  @IsUUID()
  idArea?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsUUID()
  idWaiter?: string;
}

/**
 * Maps `ps_create_table(p_id_branch, p_id_area, p_number, p_capacity,
 * p_name DEFAULT NULL, p_pos_x DEFAULT NULL, p_pos_y DEFAULT NULL,
 * p_shape DEFAULT NULL)`.
 */
export class CreateTableDto {
  @IsUUID()
  idBranch!: string;

  @IsUUID()
  idArea!: string;

  @IsInt()
  number!: number;

  @IsInt()
  capacity!: number;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  posX?: number;

  @IsOptional()
  @IsNumber()
  posY?: number;

  @IsOptional()
  @IsString()
  shape?: string;
}

/**
 * Maps `ps_update_table(p_id_table, p_id_area DEFAULT NULL, p_number
 * DEFAULT NULL, p_capacity DEFAULT NULL, p_name DEFAULT NULL, p_pos_x
 * DEFAULT NULL, p_pos_y DEFAULT NULL, p_shape DEFAULT NULL)`.
 * `p_id_table` travels via the route param, not here.
 */
export class UpdateTableDto {
  @IsOptional()
  @IsUUID()
  idArea?: string;

  @IsOptional()
  @IsInt()
  number?: number;

  @IsOptional()
  @IsInt()
  capacity?: number;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  posX?: number;

  @IsOptional()
  @IsNumber()
  posY?: number;

  @IsOptional()
  @IsString()
  shape?: string;
}

/**
 * Maps `ps_reserve_table(p_id_table, p_customer_name, p_reservation_time)`.
 * `p_id_table` travels via the route param, not here.
 */
export class ReserveTableDto {
  @IsString()
  customerName!: string;

  @IsDateString()
  reservationTime!: string;
}

/**
 * Maps `ps_set_table_service(p_id_table, p_out_of_service, p_reason
 * DEFAULT NULL)`. `p_id_table` travels via the route param, not here.
 */
export class SetTableServiceDto {
  @IsBoolean()
  outOfService!: boolean;

  @IsOptional()
  @IsString()
  reason?: string;
}
