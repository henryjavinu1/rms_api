import { query } from '@/helpers/db.helper';
import { CreateCustomerAddressDto, UpdateCustomerAddressDto } from '@/models/customers/customerAddresses.dto';

/** Row shape returned by `customers.fn_get_customer_addresses` (RETURNS TABLE). */
export interface FnGetCustomerAddressesRow {
  id_customer_address: string;
  alias: string;
  address: string;
  reference: string | null;
  zone: string | null;
  is_default: boolean;
}

interface QueryRow<T> {
  result: T;
}

/** `fn_get_customer_addresses` RETURNS TABLE — read via `rows` directly. */
export async function getCustomerAddresses(idCustomer: string): Promise<FnGetCustomerAddressesRow[]> {
  return query<FnGetCustomerAddressesRow>(
    'SELECT * FROM customers.fn_get_customer_addresses($1)',
    [idCustomer],
  );
}

/** `ps_create_customer_address` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createCustomerAddress(
  idCustomer: string,
  dto: CreateCustomerAddressDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT customers.ps_create_customer_address($1, $2, $3, $4, $5, $6) AS result',
    [idCustomer, dto.alias, dto.address, dto.reference ?? null, dto.zone ?? null, dto.isDefault ?? false],
  );
  return rows[0].result;
}

/** `ps_update_customer_address` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateCustomerAddress(
  idCustomerAddress: string,
  dto: UpdateCustomerAddressDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT customers.ps_update_customer_address($1, $2, $3, $4, $5, $6) AS result',
    [
      idCustomerAddress,
      dto.alias ?? null,
      dto.address ?? null,
      dto.reference ?? null,
      dto.zone ?? null,
      dto.isDefault ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_customer_address` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteCustomerAddress(idCustomerAddress: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT customers.ps_delete_customer_address($1) AS result',
    [idCustomerAddress],
  );
  return rows[0].result;
}
