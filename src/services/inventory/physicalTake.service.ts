import { query } from '@/helpers/db.helper';
import {
  CreatePhysicalTakeDto,
  PhysicalCountDetailInput,
} from '@/models/inventory/physicalTake.dto';

/** Row shape returned by `inventory.fn_get_physical_take_products` (RETURNS TABLE). */
export interface FnGetPhysicalTakeProductsRow {
  id_product: string;
  product_code: string;
  product_name: string;
  unit_abbr: string;
  system_quantity: number;
  counted_quantity: number | null;
  has_count: boolean;
  difference: number | null;
}

/** `inventory.ps_register_physical_count` RETURNS TABLE (single summary row). */
export interface PsRegisterPhysicalCountRow {
  o_registered_count: number;
}

/** `inventory.ps_close_physical_take` RETURNS TABLE (single summary row). */
export interface PsClosePhysicalTakeRow {
  o_id_physical_take: string;
  o_status: string;
  o_adjustments_posted: number;
}

interface ClientValidationError extends Error {
  code?: string;
}

/**
 * Same `RAISE EXCEPTION` → SQLSTATE P0001 → 400 convention used module-wide
 * (see `physicalTake.controller.ts#handleError`) is reused here for
 * client-side `details` shape errors raised before ever reaching Postgres —
 * same pattern as `stock.service.ts#clientValidationError`.
 */
function clientValidationError(message: string): ClientValidationError {
  const err = new Error(message) as ClientValidationError;
  err.code = 'P0001';
  return err;
}

/**
 * Validates the shape of each `p_details` jsonb element client-side before
 * it ever reaches Postgres. Same "fail fast with a 400-shaped error, defer
 * the deeper business rule to SQL" judgment as
 * `stock.service.ts#validateManualMovementDetails` — existence of
 * `idProduct`/the physical take's own OPEN-status check are left to
 * `ps_register_physical_count` itself, not duplicated here.
 */
function validatePhysicalCountDetails(
  details: unknown,
): asserts details is PhysicalCountDetailInput[] {
  if (!Array.isArray(details) || details.length === 0) {
    throw clientValidationError('Debe incluir al menos un conteo de producto.');
  }

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  details.forEach((item, index) => {
    if (typeof item !== 'object' || item === null) {
      throw clientValidationError(`details[${index}] debe ser un objeto.`);
    }

    const candidate = item as Record<string, unknown>;

    if (typeof candidate.idProduct !== 'string' || !uuidPattern.test(candidate.idProduct)) {
      throw clientValidationError(`details[${index}].idProduct debe ser un uuid válido.`);
    }

    if (
      candidate.idLocation !== undefined &&
      (typeof candidate.idLocation !== 'string' || !uuidPattern.test(candidate.idLocation))
    ) {
      throw clientValidationError(`details[${index}].idLocation debe ser un uuid válido.`);
    }

    if (
      typeof candidate.countedQuantity !== 'number' ||
      Number.isNaN(candidate.countedQuantity)
    ) {
      throw clientValidationError(`details[${index}].countedQuantity debe ser un número.`);
    }

    if (candidate.observations !== undefined && typeof candidate.observations !== 'string') {
      throw clientValidationError(`details[${index}].observations debe ser texto.`);
    }
  });
}

/** Builds the `p_details` jsonb payload from the validated DTO array. */
function buildPhysicalCountDetailsPayload(details: PhysicalCountDetailInput[]): string {
  return JSON.stringify(
    details.map((item) => ({
      id_product: item.idProduct,
      id_location: item.idLocation ?? null,
      counted_quantity: item.countedQuantity,
      observations: item.observations ?? null,
    })),
  );
}

/**
 * `ps_create_physical_take` RETURNS uuid — read via `rows[0].id`. `idUser`
 * is passed in separately (sourced from `req.auth.idUser` by the
 * controller, never from the DTO body — see
 * `physicalTake.dto.ts#CreatePhysicalTakeDto` header).
 */
export async function createPhysicalTake(
  dto: CreatePhysicalTakeDto,
  idUser: string,
): Promise<string> {
  const rows = await query<{ id: string }>(
    'SELECT inventory.ps_create_physical_take($1, $2, $3, $4, $5, $6, $7) AS id',
    [
      dto.idBranch,
      dto.idWarehouse,
      dto.name,
      dto.startDate,
      idUser,
      dto.idLocation ?? null,
      dto.descriptions ?? null,
    ],
  );
  return rows[0].id;
}

/** `fn_get_physical_take_products` RETURNS TABLE — read via the full `rows` array. */
export async function getPhysicalTakeProducts(
  idPhysicalTake: string,
): Promise<FnGetPhysicalTakeProductsRow[]> {
  return query<FnGetPhysicalTakeProductsRow>(
    'SELECT * FROM inventory.fn_get_physical_take_products($1)',
    [idPhysicalTake],
  );
}

/**
 * `ps_register_physical_count` RETURNS TABLE (single summary row) — read
 * via `rows[0]`. `details` is validated client-side (see
 * `validatePhysicalCountDetails` above) and serialized to a
 * jsonb-compatible JSON string before being passed as `$3`, same "`pg`
 * sends a JS string as `text`, Postgres implicitly casts it to `jsonb`"
 * convention as `stock.service.ts#createManualMovement`. `idUser` is passed
 * in separately (sourced from `req.auth.idUser` by the controller — see
 * `physicalTake.dto.ts#RegisterPhysicalCountDto` header).
 */
export async function registerPhysicalCount(
  idPhysicalTake: string,
  details: unknown,
  idUser: string,
): Promise<PsRegisterPhysicalCountRow> {
  validatePhysicalCountDetails(details);
  const detailsPayload = buildPhysicalCountDetailsPayload(details);

  const rows = await query<PsRegisterPhysicalCountRow>(
    'SELECT * FROM inventory.ps_register_physical_count($1, $2, $3)',
    [idPhysicalTake, idUser, detailsPayload],
  );
  return rows[0];
}

/**
 * `ps_close_physical_take` RETURNS TABLE (single summary row) — read via
 * `rows[0]`. `idUser` is passed in separately (sourced from
 * `req.auth.idUser` by the controller — see
 * `physicalTake.dto.ts#ClosePhysicalTakeDto` header).
 */
export async function closePhysicalTake(
  idPhysicalTake: string,
  idUser: string,
  closingObservations: string | undefined,
): Promise<PsClosePhysicalTakeRow> {
  const rows = await query<PsClosePhysicalTakeRow>(
    'SELECT * FROM inventory.ps_close_physical_take($1, $2, $3)',
    [idPhysicalTake, idUser, closingObservations ?? null],
  );
  return rows[0];
}
