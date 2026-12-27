import type { NextFunction, Request, Response } from 'express';
import {
  createCategory,
  createIncomeSource,
  listCategories,
  listIncomeSources,
  updateCategory,
} from './categories.service.js';

export async function listCategoriesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const includeArchived = req.query.includeArchived === 'true';
    const categories = await listCategories(req.auth!.userId, includeArchived);
    res.status(200).json({ success: true, data: { categories } });
  } catch (err) {
    next(err);
  }
}

export async function createCategoryController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const category = await createCategory(req.auth!.userId, req.body);
    res.status(201).json({ success: true, data: { category } });
  } catch (err) {
    next(err);
  }
}

export async function updateCategoryController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const category = await updateCategory(req.auth!.userId, String(req.params.id), req.body);
    res.status(200).json({ success: true, data: { category } });
  } catch (err) {
    next(err);
  }
}

export async function listIncomeSourcesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const sources = await listIncomeSources(req.auth!.userId);
    res.status(200).json({ success: true, data: { sources } });
  } catch (err) {
    next(err);
  }
}

export async function createIncomeSourceController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const source = await createIncomeSource(req.auth!.userId, req.body);
    res.status(201).json({ success: true, data: { source } });
  } catch (err) {
    next(err);
  }
}
