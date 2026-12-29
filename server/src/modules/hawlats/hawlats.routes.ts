import { Router } from 'express';
import { createHawlatSchema, settleHawlatSchema } from '@finlo/shared';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createHawlatController,
  deleteHawlatController,
  listHawlatsController,
  settleHawlatController,
} from './hawlats.controller.js';

export const hawlatsRouter = Router();

hawlatsRouter.use(requireAuth);
hawlatsRouter.get('/', listHawlatsController);
hawlatsRouter.post('/', validate({ body: createHawlatSchema }), createHawlatController);
hawlatsRouter.post('/:id/settle', validate({ body: settleHawlatSchema }), settleHawlatController);
hawlatsRouter.delete('/:id', deleteHawlatController);
