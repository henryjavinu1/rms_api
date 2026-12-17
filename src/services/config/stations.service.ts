import { query } from '@/helpers/db.helper';
import { CreateStationDto, GetStationsFiltersDto, UpdateStationDto } from '@/models/config/stations.dto';

/** Row shape returned by `config.fn_get_station_by_id` (RETURNS TABLE). */
export interface FnGetStationByIdRow {
  id_station: string;
  id_branch: string;
  name: string;
  id_printer: string | null;
  printer_name: string | null;
  has_screen: boolean;
  is_active: boolean;
}

/** Row shape returned by `config.fn_get_stations_filters` (RETURNS TABLE). */
export interface FnGetStationsFiltersRow {
  id_station: string;
  name: string;
  printer_name: string | null;
  has_screen: boolean;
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

export async function getStationById(idStation: string): Promise<FnGetStationByIdRow> {
  const rows = await query<FnGetStationByIdRow>(
    'SELECT * FROM config.fn_get_station_by_id($1)',
    [idStation],
  );
  return rows[0];
}

export async function getStationsFilters(
  dto: GetStationsFiltersDto,
): Promise<FnGetStationsFiltersRow[]> {
  return query<FnGetStationsFiltersRow>(
    'SELECT * FROM config.fn_get_stations_filters($1, $2, $3, $4)',
    [
      dto.idBranch ?? null,
      toNullableBoolean(dto.isActive),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_create_station` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createStation(dto: CreateStationDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT config.ps_create_station($1, $2, $3, $4) AS result',
    [
      dto.idBranch,
      dto.name,
      dto.hasScreen ?? null,
      dto.idPrinter ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_update_station` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateStation(idStation: string, dto: UpdateStationDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT config.ps_update_station($1, $2, $3, $4, $5) AS result',
    [
      idStation,
      dto.name ?? null,
      dto.hasScreen ?? null,
      dto.idPrinter ?? null,
      dto.isActive ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_station` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteStation(idStation: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT config.ps_delete_station($1) AS result',
    [idStation],
  );
  return rows[0].result;
}
