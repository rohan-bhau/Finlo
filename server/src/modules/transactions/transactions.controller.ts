import type { NextFunction, Request, Response } from 'express';
import type { ListTransactionsQuery } from '@finlo/shared';
import {
  createExpenseTransaction,
  createIncomeTransaction,
  createTransferTransaction,
  deleteTransaction,
  getRepeatSuggestions,
  listTransactions,
  updateTransaction,
} from './transactions.service.js';

export async function listTransactionsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await listTransactions(
      req.auth!.userId,
      req.query as unknown as ListTransactionsQuery
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function suggestionsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const suggestions = await getRepeatSuggestions(req.auth!.userId);
    res.status(200).json({ success: true, data: { suggestions } });
  } catch (err) {
    next(err);
  }
}

export async function createIncomeController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const transaction = await createIncomeTransaction(req.auth!.userId, req.body);
    res.status(201).json({ success: true, data: { transaction } });
  } catch (err) {
    next(err);
  }
}

export async function createExpenseController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const transaction = await createExpenseTransaction(req.auth!.userId, req.body);
    res.status(201).json({ success: true, data: { transaction } });
  } catch (err) {
    next(err);
  }
}

export async function createTransferController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await createTransferTransaction(req.auth!.userId, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateTransactionController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const transaction = await updateTransaction(
      req.auth!.userId,
      String(req.params.id),
      req.body
    );
    res.status(200).json({ success: true, data: { transaction } });
  } catch (err) {
    next(err);
  }
}

export async function deleteTransactionController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await deleteTransaction(req.auth!.userId, String(req.params.id));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
