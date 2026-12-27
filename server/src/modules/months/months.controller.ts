import type { NextFunction, Request, Response } from 'express';
import { getCurrentDashboard, getMonthDetail, listMonthCards } from './months.service.js';

export async function currentDashboardController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getCurrentDashboard(req.auth!.userId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listMonthsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const months = await listMonthCards(req.auth!.userId);
    res.status(200).json({ success: true, data: { months } });
  } catch (err) {
    next(err);
  }
}

export async function monthDetailController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getMonthDetail(req.auth!.userId, String(req.params.yearMonth));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
