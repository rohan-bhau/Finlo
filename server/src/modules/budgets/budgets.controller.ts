import type { NextFunction, Request, Response } from 'express';
import { listMonthlyBudgets, upsertMonthlyBudget } from './budgets.service.js';

export async function listBudgetsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const yearMonth =
      typeof req.query.yearMonth === 'string' ? req.query.yearMonth : undefined;
    const data = await listMonthlyBudgets(req.auth!.userId, yearMonth);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function upsertBudgetController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const budget = await upsertMonthlyBudget(req.auth!.userId, req.body);
    res.status(200).json({ success: true, data: { budget } });
  } catch (err) {
    next(err);
  }
}
