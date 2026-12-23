import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

/**
 * PRINTERS. Maps the 5 `config.*` printer functions from
 * `database/functions/02_config.sql` (lines 10-98) — config-module, phase
 * 3/9 of the rms_api plan. Same conventions consolidated during
 * security-module (design #568, summary #587): string-shaped query DTOs
 * (no `@Type()`, no `reflect-metadata` in this repo), coercion done in the
 * service layer.
 */

/** Allowed values for `connection_type` enforced by `ps_create_printer`/`ps_update_printer`. */
const CONNECTION_TYPES = ['USB', 'RED', 'BLUETOOTH'] as const;

/** Allowed values for `usage` enforced by `ps_create_printer`/`ps_update_printer`. */
const PRINTER_USAGES = ['RECIBO', 'COMANDA', 'FACTURA'] as const;

/** Allowed values for `paper_width` (smallint) enforced by `ps_create_printer`/`ps_update_printer`. */
const PAPER_WIDTHS = [58, 80] as const;

/**
 * Query-param filters for `config.fn_get_printers_filters`. Bound via
 * validateQueryDto against req.query — GET / has no body.
 */
export class GetPrintersFiltersDto {
  @IsOptional()
  @IsUUID()
  idBranch?: string;

  @IsOptional()
  @IsIn(PRINTER_USAGES)
  usage?: (typeof PRINTER_USAGES)[number];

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
 * Maps `config.ps_create_printer(p_id_branch,p_name,p_connection_type,
 * p_paper_width,p_usage,p_address DEFAULT NULL)`. SQL-side already
 * validates connection_type/paper_width/usage against their allowlists;
 * mirrored here for a faster 400 without a round-trip to Postgres.
 */
export class CreatePrinterDto {
  @IsUUID()
  idBranch!: string;

  @IsString()
  name!: string;

  @IsIn(CONNECTION_TYPES)
  connectionType!: (typeof CONNECTION_TYPES)[number];

  @IsInt()
  @IsIn(PAPER_WIDTHS)
  paperWidth!: (typeof PAPER_WIDTHS)[number];

  @IsIn(PRINTER_USAGES)
  usage!: (typeof PRINTER_USAGES)[number];

  @IsOptional()
  @IsString()
  address?: string;
}

/**
 * Maps `config.ps_update_printer(p_id_printer,p_name,p_connection_type,
 * p_address,p_paper_width,p_usage,p_is_active)`. All fields optional
 * (partial update).
 */
export class UpdatePrinterDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(CONNECTION_TYPES)
  connectionType?: (typeof CONNECTION_TYPES)[number];

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsInt()
  @IsIn(PAPER_WIDTHS)
  paperWidth?: (typeof PAPER_WIDTHS)[number];

  @IsOptional()
  @IsIn(PRINTER_USAGES)
  usage?: (typeof PRINTER_USAGES)[number];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
