import { Router } from 'express';
import {
  changePasswordSchema,
  deleteAccountSchema,
  exportQuerySchema,
  setPasswordSchema,
  updateProfileSchema,
} from '@finlo/shared';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  changePasswordController,
  createExportTicketController,
  deleteAccountController,
  downloadExportFileController,
  exportDataController,
  getProfileController,
  listSessionsController,
  revokeOtherSessionsController,
  revokeSessionController,
  setPasswordController,
  updateProfileController,
} from './profile.controller.js';

export const profileRouter = Router();

// Secured by single-use 256-bit 90-second ticket so OS download managers can fetch files directly
profileRouter.get('/export-download/:ticket', downloadExportFileController);

profileRouter.use(requireAuth);
profileRouter.get('/', getProfileController);
profileRouter.patch('/', validate({ body: updateProfileSchema }), updateProfileController);
profileRouter.post(
  '/change-password',
  validate({ body: changePasswordSchema }),
  changePasswordController
);
profileRouter.post(
  '/set-password',
  validate({ body: setPasswordSchema }),
  setPasswordController
);
profileRouter.get('/sessions', listSessionsController);
profileRouter.delete('/sessions/:id', revokeSessionController);
profileRouter.delete('/sessions', revokeOtherSessionsController);
profileRouter.get('/export', validate({ query: exportQuerySchema }), exportDataController);
profileRouter.post(
  '/export-ticket',
  validate({ body: exportQuerySchema }),
  createExportTicketController
);
profileRouter.delete('/', validate({ body: deleteAccountSchema }), deleteAccountController);
