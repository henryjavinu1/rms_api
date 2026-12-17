import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  ChangePurchaseOrderStatusDto,
  CreatePurchaseOrderDto,
  GetPurchaseOrdersFiltersDto,
} from '@/models/inventory/purchaseOrders.dto';
import * as purchaseOrdersService from '@/services/inventory/purchaseOrders.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01..12: P0001 is a business-rule validation
 * failure here (supplier/warehouse not found or inactive, invalid status,
 * empty details), mapped to 400 — never 401 (auth-only).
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
    const result = await purchaseOrdersService.getPurchaseOrderByIdFull(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getFilters(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetPurchaseOrdersFiltersDto;
  try {
    const result = await purchaseOrdersService.getPurchaseOrdersFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreatePurchaseOrderDto;
  try {
    const result = await purchaseOrdersService.createPurchaseOrder(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function changeStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as ChangePurchaseOrderStatusDto;
  try {
    const result = await purchaseOrdersService.changePurchaseOrderStatus(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
