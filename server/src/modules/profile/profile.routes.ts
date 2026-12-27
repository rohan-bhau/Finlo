import { Router } from 'express';
import {
  changePasswordSchema,
  deleteAccountSchema,
  exportQuerySchema,
  updateProfileSchema,
} from '@finlo/shared';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  changePasswordController,
  deleteAccountController,
  exportDataController,
  getProfileController,
  listSessionsController,
  revokeOtherSessionsController,
  revokeSessionController,
  updateProfileController,
} from './profile.controller.js';

export const profileRouter = Router();

profileRouter.use(requireAuth);
profileRouter.get('/', getProfileController);
profileRouter.patch('/', validate({ body: updateProfileSchema }), updateProfileController);
profileRouter.post(
  '/change-password',
  validate({ body: changePasswordSchema }),
  changePasswordController
);
profileRouter.get('/sessions', listSessionsController);
profileRouter.delete('/sessions/:id', revokeSessionController);
profileRouter.delete('/sessions', revokeOtherSessionsController);
profileRouter.get('/export', validate({ query: exportQuerySchema }), exportDataController);
profileRouter.delete('/', validate({ body: deleteAccountSchema }), deleteAccountController);
