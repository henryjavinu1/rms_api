import { query } from '@/helpers/db.helper';
import { CreatePrinterDto, GetPrintersFiltersDto, UpdatePrinterDto } from '@/models/config/printers.dto';

/** Row shape returned by `config.fn_get_printer_by_id` (RETURNS TABLE). */
export interface FnGetPrinterByIdRow {
  id_printer: string;
  id_branch: string;
  name: string;
  connection_type: string;
  address: string | null;
  paper_width: number;
  usage: string;
  is_active: boolean;
}

/** Row shape returned by `config.fn_get_printers_filters` (RETURNS TABLE). */
export interface FnGetPrintersFiltersRow {
  id_printer: string;
  name: string;
  connection_type: string;
  paper_width: number;
  usage: string;
  is_active: boolean;
  total_count: string;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: 'true' | 'false' | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

export async function getPrinterById(idPrinter: string): Promise<FnGetPrinterByIdRow> {
  const rows = await query<FnGetPrinterByIdRow>(
    'SELECT * FROM config.fn_get_printer_by_id($1)',
    [idPrinter],
  );
  return rows[0];
}

export async function getPrintersFilters(
  dto: GetPrintersFiltersDto,
): Promise<FnGetPrintersFiltersRow[]> {
  return query<FnGetPrintersFiltersRow>(
    'SELECT * FROM config.fn_get_printers_filters($1, $2, $3, $4, $5)',
    [
      dto.idBranch ?? null,
      dto.usage ?? null,
      toNullableBoolean(dto.isActive),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_create_printer` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createPrinter(dto: CreatePrinterDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT config.ps_create_printer($1, $2, $3, $4, $5, $6) AS result',
    [
      dto.idBranch,
      dto.name,
      dto.connectionType,
      dto.paperWidth,
      dto.usage,
      dto.address ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_update_printer` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updatePrinter(idPrinter: string, dto: UpdatePrinterDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT config.ps_update_printer($1, $2, $3, $4, $5, $6, $7) AS result',
    [
      idPrinter,
      dto.name ?? null,
      dto.connectionType ?? null,
      dto.address ?? null,
      dto.paperWidth ?? null,
      dto.usage ?? null,
      dto.isActive ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_printer` RETURNS scalar text — read via `rows[0].result`. */
export async function deletePrinter(idPrinter: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT config.ps_delete_printer($1) AS result',
    [idPrinter],
  );
  return rows[0].result;
}
