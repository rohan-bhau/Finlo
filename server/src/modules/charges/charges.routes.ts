import { Router } from 'express';
import { chargePreviewSchema, updateChargeRuleSchema } from '@finlo/shared';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  listChargeRulesController,
  monthlyChargeUsageController,
  previewChargeController,
  resetChargeRulesController,
  updateChargeRuleController,
} from './charges.controller.js';

export const chargesRouter = Router();

chargesRouter.use(requireAuth);
chargesRouter.get('/rules', listChargeRulesController);
chargesRouter.patch(
  '/rules/:id',
  validate({ body: updateChargeRuleSchema }),
  updateChargeRuleController
);
chargesRouter.post('/rules/reset', resetChargeRulesController);
chargesRouter.get('/monthly-usage', monthlyChargeUsageController);
chargesRouter.post('/preview', validate({ body: chargePreviewSchema }), previewChargeController);
