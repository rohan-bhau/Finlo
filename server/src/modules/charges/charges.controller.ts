import type { NextFunction, Request, Response } from 'express';
import {
  getMonthlyChargeUsage,
  listChargeRules,
  previewCashoutCharge,
  resetChargeRulesToDefault,
  updateChargeRule,
} from './charges.service.js';

export async function listChargeRulesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rules = await listChargeRules(req.auth!.userId);
    res.status(200).json({ success: true, data: { rules } });
  } catch (err) {
    next(err);
  }
}

export async function updateChargeRuleController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rule = await updateChargeRule(req.auth!.userId, String(req.params.id), req.body);
    res.status(200).json({ success: true, data: { rule } });
  } catch (err) {
    next(err);
  }
}

export async function resetChargeRulesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rules = await resetChargeRulesToDefault(req.auth!.userId);
    res.status(200).json({ success: true, data: { rules } });
  } catch (err) {
    next(err);
  }
}

export async function monthlyChargeUsageController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const yearMonth =
      typeof req.query.yearMonth === 'string' ? req.query.yearMonth : undefined;
    const usage = await getMonthlyChargeUsage(req.auth!.userId, yearMonth);
    res.status(200).json({ success: true, data: usage });
  } catch (err) {
    next(err);
  }
}

export async function previewChargeController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const preview = await previewCashoutCharge(req.auth!.userId, req.body);
    res.status(200).json({ success: true, data: preview });
  } catch (err) {
    next(err);
  }
}
