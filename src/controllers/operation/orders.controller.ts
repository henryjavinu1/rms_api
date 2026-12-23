import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  AddOrderItemDto,
  CancelOrderDto,
  CancelOrderItemAuthorizedDto,
  CreateOrderDto,
  GetOrdersFiltersDto,
  MergeTablesDto,
  MoveTableDto,
  SendOrderToKitchenDto,
  TransferOrderItemsDto,
  UpdateOrderItemQuantityDto,
} from '@/models/operation/orders.dto';
import * as ordersService from '@/services/operation/orders.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reused across config/inventory/customers/operation (areas +
 * tables, PR 1/5; orders core, PR 2/5): P0001 is a business-rule
 * validation failure here (order not found, invalid order_type, table not
 * available, missing guests/customer, product not available, missing
 * required modifier, order not open/pending, item not found, item already
 * sent to kitchen, item cannot be cancelled in its current state, missing
 * cancel reason, invalid authorizing user, table destination not
 * available, order does not admit the requested lifecycle action), mapped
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

export async function nextNumber(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await ordersService.nextOrderNumber(req.params.idBranch);
    res.json(ok({ order_number: result }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await ordersService.getOrderByIdFull(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetOrdersFiltersDto;
  try {
    const result = await ordersService.getOrdersFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_created_by` is taken from `req.auth.idUser` (NOT from the body) —
 * same "who did this" self-identity convention already established for
 * `purchaseReceipts.controller.ts#create`. `p_id_waiter`, by contrast, DOES
 * travel via the body (`CreateOrderDto.idWaiter`) since it is business
 * data (the server assigned to the table), not the caller's own identity.
 */
export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateOrderDto;
  try {
    const createdBy = req.auth!.idUser;
    const idOrder = await ordersService.createOrder(dto, createdBy);
    res.json(ok({ id_order: idOrder }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function recalculateTotals(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const total = await ordersService.recalculateOrderTotals(req.params.id);
    res.json(ok({ total }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function addItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as AddOrderItemDto;
  try {
    const idOrderItem = await ordersService.addOrderItem(req.params.id, dto);
    res.json(ok({ id_order_item: idOrderItem }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function updateItemQuantity(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as UpdateOrderItemQuantityDto;
  try {
    const idOrderItem = await ordersService.updateOrderItemQuantity(req.params.idItem, dto);
    res.json(ok({ id_order_item: idOrderItem }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function removeItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const message = await ordersService.removeOrderItem(req.params.idItem);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_cancelled_by` is taken from `req.auth.idUser` (NOT from the body) —
 * "who is cancelling this item right now". `p_authorized_by` DOES travel
 * via the body (`CancelOrderItemAuthorizedDto.authorizedBy`, required):
 * it is a real, possibly DIFFERENT supervisor who authorized the
 * cancellation, validated by the SQL function against `security.users`.
 */
export async function cancelItemAuthorized(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as CancelOrderItemAuthorizedDto;
  try {
    const cancelledBy = req.auth!.idUser;
    const idOrder = await ordersService.cancelOrderItemAuthorized(
      req.params.idItem,
      dto,
      cancelledBy,
    );
    res.json(ok({ id_order: idOrder }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function sendToKitchen(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = (req.body ?? {}) as SendOrderToKitchenDto;
  try {
    const result = await ordersService.sendOrderToKitchen(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function markItemDelivered(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const idOrderItem = await ordersService.markItemDelivered(req.params.idItem);
    res.json(ok({ id_order_item: idOrderItem }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function requestAccount(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const idOrder = await ordersService.requestAccount(req.params.id);
    res.json(ok({ id_order: idOrder }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function resumeOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const idOrder = await ordersService.resumeOrder(req.params.id);
    res.json(ok({ id_order: idOrder }));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_cancelled_by` is taken from `req.auth.idUser` (NOT from the body) —
 * "who is cancelling this order right now". `p_authorized_by` DOES
 * travel via the body (`CancelOrderDto.authorizedBy`, optional): the SQL
 * function only requires it when the order already has items sent to
 * kitchen, so it stays optional at the DTO level.
 */
export async function cancelOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CancelOrderDto;
  try {
    const cancelledBy = req.auth!.idUser;
    const idOrder = await ordersService.cancelOrder(req.params.id, dto, cancelledBy);
    res.json(ok({ id_order: idOrder }));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_moved_by` is taken from `req.auth.idUser` (NOT from the body) —
 * "who is moving this order right now". `p_reason`/`p_authorized_by` DO
 * travel via the body (`MoveTableDto`, both optional): recorded for audit
 * in `order_table_moves`, never validated/required by the SQL function.
 */
export async function moveTable(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as MoveTableDto;
  try {
    const movedBy = req.auth!.idUser;
    const idOrder = await ordersService.moveTable(req.params.id, dto, movedBy);
    res.json(ok({ id_order: idOrder }));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_moved_by` is taken from `req.auth.idUser` (NOT from the body), same
 * convention as `moveTable` above.
 */
export async function mergeTables(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as MergeTablesDto;
  try {
    const movedBy = req.auth!.idUser;
    const idOrder = await ordersService.mergeTables(dto, movedBy);
    res.json(ok({ id_order: idOrder }));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_moved_by` is taken from `req.auth.idUser` (NOT from the body), same
 * convention as `moveTable`/`mergeTables` above.
 */
export async function transferItems(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as TransferOrderItemsDto;
  try {
    const movedBy = req.auth!.idUser;
    const count = await ordersService.transferOrderItems(dto, movedBy);
    res.json(ok({ items_transferred: count }));
  } catch (err) {
    handleError(err, res, next);
  }
}
