import { query } from '@/helpers/db.helper';
import {
  CreateFiscalAuthorizationDto,
  GetFiscalAuthorizationsFiltersDto,
  UpdateFiscalAuthorizationDto,
} from '@/models/security/fiscalAuthorizations.dto';

/** Row shape returned by `security.fn_get_fiscal_authorization_by_id` (RETURNS TABLE). */
export interface FnGetFiscalAuthorizationByIdRow {
  id_fiscal_authorization: string;
  id_branch: string;
  document_type: string;
  cai: string;
  establishment_number: string;
  emission_point: string;
  register_number: string;
  range_start: string;
  range_end: string;
  authorization_date: string;
  expiration_date: string;
  is_active: boolean;
  notes: string | null;
}

/** Row shape returned by `security.fn_get_fiscal_authorizations_filters` (RETURNS TABLE). */
export interface FnGetFiscalAuthorizationsFiltersRow {
  id_fiscal_authorization: string;
  id_branch: string;
  document_type: string;
  cai: string;
  range_start: string;
  range_end: string;
  expiration_date: string;
  is_active: boolean;
  is_expired: boolean;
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

export async function getFiscalAuthorizationById(
  idFiscalAuthorization: string,
): Promise<FnGetFiscalAuthorizationByIdRow> {
  const rows = await query<FnGetFiscalAuthorizationByIdRow>(
    'SELECT * FROM security.fn_get_fiscal_authorization_by_id($1)',
    [idFiscalAuthorization],
  );
  return rows[0];
}

export async function getFiscalAuthorizationsFilters(
  dto: GetFiscalAuthorizationsFiltersDto,
): Promise<FnGetFiscalAuthorizationsFiltersRow[]> {
  return query<FnGetFiscalAuthorizationsFiltersRow>(
    'SELECT * FROM security.fn_get_fiscal_authorizations_filters($1, $2, $3, $4, $5)',
    [
      dto.idBranch ?? null,
      dto.documentType ?? null,
      toNullableBoolean(dto.isActive),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_create_fiscal_authorization` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createFiscalAuthorization(
  dto: CreateFiscalAuthorizationDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT security.ps_create_fiscal_authorization($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) AS result',
    [
      dto.idBranch,
      dto.cai,
      dto.establishmentNumber,
      dto.emissionPoint,
      dto.registerNumber,
      dto.rangeStart,
      dto.rangeEnd,
      dto.authorizationDate,
      dto.expirationDate,
      dto.isActive ?? null,
      dto.notes ?? null,
      dto.documentType ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_update_fiscal_authorization` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateFiscalAuthorization(
  idFiscalAuthorization: string,
  dto: UpdateFiscalAuthorizationDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT security.ps_update_fiscal_authorization($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) AS result',
    [
      idFiscalAuthorization,
      dto.idBranch ?? null,
      dto.cai ?? null,
      dto.establishmentNumber ?? null,
      dto.emissionPoint ?? null,
      dto.registerNumber ?? null,
      dto.rangeStart ?? null,
      dto.rangeEnd ?? null,
      dto.authorizationDate ?? null,
      dto.expirationDate ?? null,
      dto.isActive ?? null,
      dto.notes ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_fiscal_authorization` RETURNS scalar uuid — read via `rows[0].result`. */
export async function deleteFiscalAuthorization(idFiscalAuthorization: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT security.ps_delete_fiscal_authorization($1) AS result',
    [idFiscalAuthorization],
  );
  return rows[0].result;
}
