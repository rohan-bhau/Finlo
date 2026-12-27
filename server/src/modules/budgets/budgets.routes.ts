import { Router } from 'express';
import { upsertBudgetSchema } from '@finlo/shared';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { listBudgetsController, upsertBudgetController } from './budgets.controller.js';

export const budgetsRouter = Router();

budgetsRouter.use(requireAuth);
budgetsRouter.get('/', listBudgetsController);
budgetsRouter.put('/', validate({ body: upsertBudgetSchema }), upsertBudgetController);
