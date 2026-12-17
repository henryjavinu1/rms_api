import { query } from '@/helpers/db.helper';
import {
  CreatePaymentMethodDto,
  GetPaymentMethodsFiltersDto,
  UpdatePaymentMethodDto,
} from '@/models/security/paymentMethods.dto';

/** Row shape returned by `security.fn_get_payment_method_by_id` / `fn_get_payment_methods` (RETURNS TABLE). */
export interface FnPaymentMethodRow {
  id_payment_method: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: 'true' | 'false' | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

export async function getPaymentMethodById(idPaymentMethod: string): Promise<FnPaymentMethodRow> {
  const rows = await query<FnPaymentMethodRow>(
    'SELECT * FROM security.fn_get_payment_method_by_id($1)',
    [idPaymentMethod],
  );
  return rows[0];
}

export async function getPaymentMethods(
  dto: GetPaymentMethodsFiltersDto,
): Promise<FnPaymentMethodRow[]> {
  return query<FnPaymentMethodRow>('SELECT * FROM security.fn_get_payment_methods($1)', [
    toNullableBoolean(dto.isActive),
  ]);
}

/** `ps_create_payment_method` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createPaymentMethod(dto: CreatePaymentMethodDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT security.ps_create_payment_method($1, $2, $3) AS result',
    [dto.name, dto.description ?? '', dto.isActive ?? null],
  );
  return rows[0].result;
}

/** `ps_update_payment_method` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updatePaymentMethod(
  idPaymentMethod: string,
  dto: UpdatePaymentMethodDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT security.ps_update_payment_method($1, $2, $3, $4) AS result',
    [idPaymentMethod, dto.name ?? null, dto.description ?? null, dto.isActive ?? null],
  );
  return rows[0].result;
}

/** `ps_delete_payment_method` RETURNS scalar text — read via `rows[0].result`. */
export async function deletePaymentMethod(idPaymentMethod: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT security.ps_delete_payment_method($1) AS result',
    [idPaymentMethod],
  );
  return rows[0].result;
}
