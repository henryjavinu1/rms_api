import { query } from '@/helpers/db.helper';
import {
  CreateCustomerTypeDto,
  GetCustomerTypesFiltersDto,
  UpdateCustomerTypeDto,
} from '@/models/customers/customerTypes.dto';

/** Row shape returned by `customers.fn_get_customer_types` (RETURNS TABLE). */
export interface FnGetCustomerTypesRow {
  id_type_customer: string;
  type_customer: string;
  observations: string | null;
  is_active: boolean;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: string | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

/** `fn_get_customer_types(p_is_active DEFAULT NULL)` RETURNS TABLE. */
export async function getCustomerTypes(
  dto: GetCustomerTypesFiltersDto,
): Promise<FnGetCustomerTypesRow[]> {
  return query<FnGetCustomerTypesRow>('SELECT * FROM customers.fn_get_customer_types($1)', [
    toNullableBoolean(dto.isActive),
  ]);
}

/** `ps_create_customer_type` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createCustomerType(dto: CreateCustomerTypeDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT customers.ps_create_customer_type($1, $2) AS result',
    [dto.typeCustomer, dto.observations ?? null],
  );
  return rows[0].result;
}

/** `ps_update_customer_type` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateCustomerType(
  idTypeCustomer: string,
  dto: UpdateCustomerTypeDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT customers.ps_update_customer_type($1, $2, $3, $4) AS result',
    [idTypeCustomer, dto.typeCustomer ?? null, dto.observations ?? null, dto.isActive ?? null],
  );
  return rows[0].result;
}

/** `ps_delete_customer_type` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteCustomerType(idTypeCustomer: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT customers.ps_delete_customer_type($1) AS result',
    [idTypeCustomer],
  );
  return rows[0].result;
}
