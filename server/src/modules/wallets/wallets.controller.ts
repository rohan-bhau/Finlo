import type { NextFunction, Request, Response } from 'express';
import {
  completeWalletOnboarding,
  createWallet,
  listWallets,
  updateWallet,
} from './wallets.service.js';

export async function listWalletsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const includeArchived = req.query.includeArchived === 'true';
    const wallets = await listWallets(req.auth!.userId, includeArchived);
    res.status(200).json({ success: true, data: { wallets } });
  } catch (err) {
    next(err);
  }
}

export async function createWalletController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const wallet = await createWallet(req.auth!.userId, req.body);
    res.status(201).json({ success: true, data: { wallet } });
  } catch (err) {
    next(err);
  }
}

export async function updateWalletController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const wallet = await updateWallet(req.auth!.userId, String(req.params.id), req.body);
    res.status(200).json({ success: true, data: { wallet } });
  } catch (err) {
    next(err);
  }
}

export async function onboardingInitController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await completeWalletOnboarding(req.auth!.userId, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
