import { query } from '@/helpers/db.helper';
import {
  CreateCustomerDto,
  GetCustomersFiltersDto,
  UpdateCustomerDto,
} from '@/models/customers/customers.dto';

/** `customers.fn_get_customer_by_id_full` RETURNS json (single object). */
export interface CustomerFull {
  id_customer: string;
  code: string;
  first_name: string;
  second_name: string | null;
  first_surname: string;
  second_surname: string | null;
  rtn_dni: string | null;
  phone: string;
  address: string;
  email: string | null;
  active_status: boolean;
  id_type_customer: string | null;
  type_customer: string | null;
  addresses: Array<{
    id_customer_address: string;
    alias: string;
    address: string;
    reference: string | null;
    zone: string | null;
    is_default: boolean;
  }>;
}

/** Row shape returned by `customers.fn_get_customers_filters` (RETURNS TABLE). */
export interface FnGetCustomersFiltersRow {
  id_customer: string;
  code: string;
  full_name: string;
  rtn_dni: string | null;
  phone: string;
  email: string | null;
  active_status: boolean;
  total_count: string;
}

/** `customers.ps_create_customer` RETURNS TABLE (single summary row). */
export interface PsCreateCustomerRow {
  o_id_customer: string;
  o_code: string;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: string | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

/** `fn_get_customer_by_id_full` RETURNS json (single object) — read via `rows[0].result`. */
export async function getCustomerByIdFull(idCustomer: string): Promise<CustomerFull> {
  const rows = await query<QueryRow<CustomerFull>>(
    'SELECT customers.fn_get_customer_by_id_full($1) AS result',
    [idCustomer],
  );
  return rows[0].result;
}

/**
 * `fn_get_customer_by_phone` RETURNS json — returns SQL `NULL` (not a
 * `RAISE EXCEPTION`) when no customer matches the phone, confirmed from
 * the function body (`IF v_id IS NULL THEN RETURN NULL`). Mapped here to
 * a plain `null` return, same "null-when-absent" convention as
 * `operationSettings.service.ts#getOperationSettings`.
 */
export async function getCustomerByPhone(phone: string): Promise<CustomerFull | null> {
  const rows = await query<QueryRow<CustomerFull | null>>(
    'SELECT customers.fn_get_customer_by_phone($1) AS result',
    [phone],
  );
  return rows[0].result ?? null;
}

/** `fn_get_customers_filters` RETURNS TABLE — read via the full `rows` array. */
export async function getCustomersFilters(
  dto: GetCustomersFiltersDto,
): Promise<FnGetCustomersFiltersRow[]> {
  return query<FnGetCustomersFiltersRow>(
    'SELECT * FROM customers.fn_get_customers_filters($1, $2, $3, $4, $5, $6)',
    [
      dto.name ?? null,
      dto.rtnDni ?? null,
      dto.phone ?? null,
      toNullableBoolean(dto.activeStatus),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_create_customer` RETURNS TABLE (single summary row) — read via `rows[0]`. */
export async function createCustomer(dto: CreateCustomerDto): Promise<PsCreateCustomerRow> {
  const rows = await query<PsCreateCustomerRow>(
    'SELECT * FROM customers.ps_create_customer($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
    [
      dto.firstName,
      dto.firstSurname,
      dto.phone,
      dto.address,
      dto.secondName ?? null,
      dto.secondSurname ?? null,
      dto.email ?? null,
      dto.rtnDni ?? null,
      dto.idTypeCustomer ?? null,
      dto.observations ?? null,
      dto.activeStatus ?? null,
    ],
  );
  return rows[0];
}

/** `ps_update_customer` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateCustomer(
  idCustomer: string,
  dto: UpdateCustomerDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT customers.ps_update_customer($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) AS result',
    [
      idCustomer,
      dto.firstName ?? null,
      dto.secondName ?? null,
      dto.firstSurname ?? null,
      dto.secondSurname ?? null,
      dto.phone ?? null,
      dto.address ?? null,
      dto.email ?? null,
      dto.rtnDni ?? null,
      dto.idTypeCustomer ?? null,
      dto.observations ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_toggle_customer_status` RETURNS scalar uuid — read via `rows[0].result`. */
export async function toggleCustomerStatus(
  idCustomer: string,
  activeStatus: boolean,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT customers.ps_toggle_customer_status($1, $2) AS result',
    [idCustomer, activeStatus],
  );
  return rows[0].result;
}

/** `ps_delete_customer` RETURNS scalar uuid — read via `rows[0].result`. */
export async function deleteCustomer(idCustomer: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT customers.ps_delete_customer($1) AS result',
    [idCustomer],
  );
  return rows[0].result;
}

/** `customers.fn_get_default_customer_id()` RETURNS scalar uuid, no params. */
export async function getDefaultCustomerId(): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT customers.fn_get_default_customer_id() AS result',
  );
  return rows[0].result;
}
