import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  currentDashboardController,
  listMonthsController,
  monthDetailController,
} from './months.controller.js';

const yearMonthParamsSchema = z
  .object({
    yearMonth: z.string().regex(/^\d{4}-\d{2}$/, 'yearMonth must be YYYY-MM'),
  })
  .strict();

export const monthsRouter = Router();

monthsRouter.use(requireAuth);
monthsRouter.get('/', listMonthsController);
monthsRouter.get('/current/dashboard', currentDashboardController);
monthsRouter.get(
  '/:yearMonth',
  validate({ params: yearMonthParamsSchema }),
  monthDetailController
);
