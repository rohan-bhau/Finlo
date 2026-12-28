import express, { Router } from 'express';
import { aiChatRequestSchema, aiTranscribeRequestSchema } from '@finlo/shared';
import { requireAuth } from '../../middleware/auth.js';
import { idempotencyGuard } from '../../middleware/idempotency.js';
import { aiCoachLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import {
  aiChatController,
  aiInsightsController,
  aiTranscribeController,
  aiTranscribeFileController,
  cancelDraftController,
  confirmDraftController,
} from './ai.controller.js';

export const aiRouter = Router();

aiRouter.use(requireAuth);
aiRouter.post('/chat', aiCoachLimiter, validate({ body: aiChatRequestSchema }), aiChatController);
aiRouter.post(
  '/transcribe',
  aiCoachLimiter,
  express.json({ limit: '7mb' }),
  validate({ body: aiTranscribeRequestSchema }),
  aiTranscribeController
);
aiRouter.post(
  '/transcribe-file',
  aiCoachLimiter,
  express.raw({ type: '*/*', limit: '7mb' }),
  aiTranscribeFileController
);
aiRouter.get('/insights', aiInsightsController);
aiRouter.post('/drafts/:id/confirm', idempotencyGuard, confirmDraftController);
aiRouter.post('/drafts/:id/cancel', cancelDraftController);
