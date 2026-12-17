import { query } from '@/helpers/db.helper';
import { CreateSupplierContactDto, UpdateSupplierContactDto } from '@/models/inventory/supplierContacts.dto';

/** Row shape returned by `inventory.fn_get_supplier_contacts` (RETURNS TABLE). */
export interface FnGetSupplierContactsRow {
  id_contact: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: string | null;
}

interface QueryRow<T> {
  result: T;
}

/** `fn_get_supplier_contacts` RETURNS TABLE — read via `rows` directly. */
export async function getSupplierContacts(idSupplier: string): Promise<FnGetSupplierContactsRow[]> {
  return query<FnGetSupplierContactsRow>(
    'SELECT * FROM inventory.fn_get_supplier_contacts($1)',
    [idSupplier],
  );
}

/** `ps_create_supplier_contact` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createSupplierContact(
  idSupplier: string,
  dto: CreateSupplierContactDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_supplier_contact($1, $2, $3, $4, $5) AS result',
    [idSupplier, dto.name, dto.phone ?? null, dto.email ?? null, dto.role ?? null],
  );
  return rows[0].result;
}

/** `ps_update_supplier_contact` RETURNS scalar text — read via `rows[0].result`. */
export async function updateSupplierContact(
  idContact: string,
  dto: UpdateSupplierContactDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_supplier_contact($1, $2, $3, $4, $5, $6) AS result',
    [
      idContact,
      dto.name ?? null,
      dto.phone ?? null,
      dto.email ?? null,
      dto.role ?? null,
      dto.isActive ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_supplier_contact` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteSupplierContact(idContact: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_supplier_contact($1) AS result',
    [idContact],
  );
  return rows[0].result;
}
