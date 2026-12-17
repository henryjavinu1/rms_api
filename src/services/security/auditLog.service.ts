import { query } from '@/helpers/db.helper';
import { GetAuditLogFiltersDto } from '@/models/security/auditLog.dto';

/** Row shape returned by `security.fn_get_audit_log_filters` (RETURNS TABLE). */
export interface FnGetAuditLogFiltersRow {
  id_audit_log: string;
  id_user: string;
  nick_name: string;
  action_code: string;
  entity: string;
  entity_id: string;
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  reason: string | null;
  authorized_by: string | null;
  authorized_by_nick: string | null;
  created_at: string;
  total_count: string;
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

export async function getAuditLogFilters(
  dto: GetAuditLogFiltersDto,
): Promise<FnGetAuditLogFiltersRow[]> {
  return query<FnGetAuditLogFiltersRow>(
    'SELECT * FROM security.fn_get_audit_log_filters($1, $2, $3, $4, $5, $6)',
    [
      dto.entity ?? null,
      dto.idUser ?? null,
      dto.dateFrom ?? null,
      dto.dateTo ?? null,
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}
