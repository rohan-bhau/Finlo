import { Router } from 'express';
import {
  createCategorySchema,
  createIncomeSourceSchema,
  updateCategorySchema,
} from '@finlo/shared';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createCategoryController,
  createIncomeSourceController,
  listCategoriesController,
  listIncomeSourcesController,
  updateCategoryController,
} from './categories.controller.js';

export const categoriesRouter = Router();
categoriesRouter.use(requireAuth);
categoriesRouter.get('/', listCategoriesController);
categoriesRouter.post('/', validate({ body: createCategorySchema }), createCategoryController);
categoriesRouter.patch('/:id', validate({ body: updateCategorySchema }), updateCategoryController);

export const incomeSourcesRouter = Router();
incomeSourcesRouter.use(requireAuth);
incomeSourcesRouter.get('/', listIncomeSourcesController);
incomeSourcesRouter.post(
  '/',
  validate({ body: createIncomeSourceSchema }),
  createIncomeSourceController
);
