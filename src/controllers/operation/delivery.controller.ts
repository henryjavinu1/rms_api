import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateDeliveryOrderDto,
  DispatchDeliveryDto,
  GetDeliveriesFiltersDto,
  ReportDeliveryNotDeliveredDto,
  SettleDeliveryDto,
} from '@/models/operation/delivery.dto';
import * as deliveryService from '@/services/operation/delivery.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention reused across config/inventory/customers/
 * operation (areas+tables PR 1/5, orders-core PR 2/5, order-lifecycle-
 * actions PR 3/5, kitchen PR 4/5): P0001 is a business-rule validation
 * failure here (missing phone/address, address does not belong to
 * customer, order not LISTO to dispatch, driver has cash pending to
 * settle, order not EN_CAMINO to confirm, order is not a delivery,
 * settlement difference without reason, missing not-delivered reason,
 * cancelling a non-reprogrammed delivery without supervisor
 * authorization), mapped to 400 — never 401 (auth-only).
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

export async function getByOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deliveryService.getDeliveryByOrder(req.params.idOrder);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getDispatchBoard(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await deliveryService.getDispatchBoard(req.params.idBranch);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetDeliveriesFiltersDto;
  try {
    const result = await deliveryService.getDeliveriesFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_created_by` is taken from `req.auth.idUser` (NOT from the body) —
 * same "who did this" self-identity convention as `orders.controller.ts#create`.
 */
export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateDeliveryOrderDto;
  try {
    const createdBy = req.auth!.idUser;
    const idOrder = await deliveryService.createDeliveryOrder(dto, createdBy);
    res.json(ok({ id_order: idOrder }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function dispatch(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as DispatchDeliveryDto;
  try {
    const idOrder = await deliveryService.dispatchDelivery(req.params.idOrder, dto);
    res.json(ok({ id_order: idOrder }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function confirm(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const idOrder = await deliveryService.confirmDelivery(req.params.idOrder);
    res.json(ok({ id_order: idOrder }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function settle(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as SettleDeliveryDto;
  try {
    const result = await deliveryService.settleDelivery(req.params.idOrder, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_authorized_by` travels via the body (`ReportDeliveryNotDeliveredDto.authorizedBy`,
 * optional) — NOT `req.auth.idUser` — same convention as
 * `orders.controller.ts#cancelItemAuthorized`/`#cancelOrder`: it is a real,
 * possibly DIFFERENT supervisor who authorizes cancelling a
 * non-reprogrammed delivery, validated only in that branch by the SQL
 * function.
 */
export async function reportNotDelivered(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as ReportDeliveryNotDeliveredDto;
  try {
    const idOrder = await deliveryService.reportDeliveryNotDelivered(req.params.idOrder, dto);
    res.json(ok({ id_order: idOrder }));
  } catch (err) {
    handleError(err, res, next);
  }
}
