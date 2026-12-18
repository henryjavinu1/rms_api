import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { GetKitchenTicketsByStationDto, UpdateItemKitchenStatusDto } from '@/models/operation/kitchen.dto';
import * as kitchenService from '@/services/operation/kitchen.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention reused across config/inventory/customers/
 * operation (areas+tables PR 1/5, orders-core PR 2/5, order-lifecycle-
 * actions PR 3/5): P0001 is a business-rule validation failure here (item
 * does not exist, invalid forward kitchen-status transition, item not in
 * LISTO to be recovered), mapped to 400 — never 401 (auth-only).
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

export async function getTicketsByStation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.query as unknown as GetKitchenTicketsByStationDto;
  try {
    const result = await kitchenService.getKitchenTicketsByStation(req.params.idStation, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function updateItemStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as UpdateItemKitchenStatusDto;
  try {
    const idOrderItem = await kitchenService.updateItemKitchenStatus(req.params.idItem, dto);
    res.json(ok({ id_order_item: idOrderItem }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function recoverItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const idOrderItem = await kitchenService.recoverKitchenItem(req.params.idItem);
    res.json(ok({ id_order_item: idOrderItem }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getMonitor(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await kitchenService.getKitchenMonitor(req.params.idBranch);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
