import type { NextFunction, Request, Response } from 'express';
import {
  createHawlat,
  deleteHawlat,
  listHawlats,
  settleHawlat,
} from './hawlats.service.js';

export async function listHawlatsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const summary = await listHawlats(req.auth!.userId);
    res.status(200).json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
}

export async function createHawlatController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const hawlat = await createHawlat(req.auth!.userId, req.body);
    res.status(201).json({ success: true, data: { hawlat } });
  } catch (err) {
    next(err);
  }
}

export async function settleHawlatController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const hawlat = await settleHawlat(req.auth!.userId, String(req.params.id), req.body);
    res.status(200).json({ success: true, data: { hawlat } });
  } catch (err) {
    next(err);
  }
}

export async function deleteHawlatController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await deleteHawlat(req.auth!.userId, String(req.params.id));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
