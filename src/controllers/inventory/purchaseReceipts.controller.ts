import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { CreatePurchaseReceiptDto } from '@/models/inventory/purchaseReceipts.dto';
import * as purchaseReceiptsService from '@/services/inventory/purchaseReceipts.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01..12: P0001 is a business-rule validation
 * failure here (order not found, order not PENDIENTE/PARCIAL, missing
 * default-holding location, empty details, product not in order,
 * quantity exceeds ordered, missing batch code/expiration date), mapped
 * to 400 — never 401 (auth-only).
 */
const BUSINESS_RULE_ERROR_CODE = 'P0001';

function handleError(err: unknown, res: Response, next: NextFunction): void {
  const pgError = err as PgError;
  if (pgError.code === BUSINESS_RULE_ERROR_CODE) {
    res.status(400).json(fail(pgError.message || 'Solicitud inválida.', 400));
    return;
  }
  next(err);
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await purchaseReceiptsService.getPurchaseReceiptByIdFull(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function listByOrder(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await purchaseReceiptsService.getPurchaseReceiptsByOrder(
      req.params.idPurchaseOrder,
    );
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `idUser` is taken from `req.auth.idUser` (NOT from the body) — same
 * "who did this" self-identity convention already established for
 * `stock.controller.ts#postMovement`/`physicalTake.controller.ts#registerCount`.
 * `ps_create_purchase_receipt`'s `p_id_user` is forwarded to
 * `ps_post_stock_movement` as who posted the resulting stock-in movement;
 * the authenticated caller IS that user, there is no legitimate case for
 * receiving merchandise "as" someone else via this endpoint.
 */
export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreatePurchaseReceiptDto;
  try {
    const idUser = req.auth!.idUser;
    const result = await purchaseReceiptsService.createPurchaseReceipt(
      req.params.idPurchaseOrder,
      dto,
      idUser,
    );
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
