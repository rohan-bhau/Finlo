import { Router } from 'express';
import {
  createWalletSchema,
  onboardingInitSchema,
  updateWalletSchema,
} from '@finlo/shared';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createWalletController,
  listWalletsController,
  onboardingInitController,
  updateWalletController,
} from './wallets.controller.js';

export const walletsRouter = Router();

walletsRouter.use(requireAuth);
walletsRouter.get('/', listWalletsController);
walletsRouter.post('/', validate({ body: createWalletSchema }), createWalletController);
walletsRouter.patch('/:id', validate({ body: updateWalletSchema }), updateWalletController);
walletsRouter.post(
  '/onboarding-init',
  validate({ body: onboardingInitSchema }),
  onboardingInitController
);
