import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { toNodeHandler } from 'better-auth/node';
import { ERROR_CODES } from '@finlo/shared';
import { env } from './config/env.js';
import { auth } from './lib/auth.js';
import { apiStandardLimiter } from './middleware/rateLimit.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { walletsRouter } from './modules/wallets/wallets.routes.js';
import { categoriesRouter, incomeSourcesRouter } from './modules/categories/categories.routes.js';
import { chargesRouter } from './modules/charges/charges.routes.js';
import { transactionsRouter } from './modules/transactions/transactions.routes.js';
import { monthsRouter } from './modules/months/months.routes.js';
import { budgetsRouter } from './modules/budgets/budgets.routes.js';
import { profileRouter } from './modules/profile/profile.routes.js';
import { aiRouter } from './modules/ai/ai.routes.js';
import { hawlatsRouter } from './modules/hawlats/hawlats.routes.js';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
    })
  );

  // Better Auth social OAuth handler must receive raw stream before express.json
  app.all('/api/better-auth/*', toNodeHandler(auth));

  // Voice transcription route allows up to 7MB base64 audio; all other routes stay capped at 100kb
  app.use('/api/ai/transcribe', express.json({ limit: '7mb' }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', apiStandardLimiter);

  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: { status: 'ok', timestampUtc: new Date().toISOString() },
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/wallets', walletsRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/income-sources', incomeSourcesRouter);
  app.use('/api/charges', chargesRouter);
  app.use('/api/transactions', transactionsRouter);
  app.use('/api/months', monthsRouter);
  app.use('/api/budgets', budgetsRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/hawlats', hawlatsRouter);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: ERROR_CODES.NOT_FOUND,
        message: 'Route not found',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
