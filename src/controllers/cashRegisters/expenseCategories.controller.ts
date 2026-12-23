import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateExpenseCategoryDto,
  GetExpenseCategoriesFiltersDto,
  UpdateExpenseCategoryDto,
} from '@/models/cashRegisters/expenseCategories.dto';
import * as expenseCategoriesService from '@/services/cashRegisters/expenseCategories.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention reused across config/inventory/customers/
 * operation/PR1-PR2 of cash-registers: P0001 is a business-rule
 * validation failure here (missing/duplicate category name, category does
 * not exist), mapped to 400 — never 401 (auth-only).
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

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetExpenseCategoriesFiltersDto;
  try {
    const result = await expenseCategoriesService.getExpenseCategories(dto.isActive);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateExpenseCategoryDto;
  try {
    const idExpenseCategory = await expenseCategoriesService.createExpenseCategory(dto);
    res.json(ok({ id_expense_category: idExpenseCategory }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateExpenseCategoryDto;
  try {
    const message = await expenseCategoriesService.updateExpenseCategory(req.params.id, dto);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const message = await expenseCategoriesService.deleteExpenseCategory(req.params.id);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}
