import { Router } from 'express';
import {
  createExpenseSchema,
  createIncomeSchema,
  createTransferSchema,
  listTransactionsQuerySchema,
  updateTransactionSchema,
} from '@finlo/shared';
import { requireAuth } from '../../middleware/auth.js';
import { idempotencyGuard } from '../../middleware/idempotency.js';
import { validate } from '../../middleware/validate.js';
import {
  createExpenseController,
  createIncomeController,
  createTransferController,
  deleteTransactionController,
  listTransactionsController,
  suggestionsController,
  updateTransactionController,
} from './transactions.controller.js';

export const transactionsRouter = Router();

transactionsRouter.use(requireAuth);
transactionsRouter.get(
  '/',
  validate({ query: listTransactionsQuerySchema }),
  listTransactionsController
);
transactionsRouter.get('/suggestions', suggestionsController);
transactionsRouter.post(
  '/income',
  idempotencyGuard,
  validate({ body: createIncomeSchema }),
  createIncomeController
);
transactionsRouter.post(
  '/expense',
  idempotencyGuard,
  validate({ body: createExpenseSchema }),
  createExpenseController
);
transactionsRouter.post(
  '/transfer',
  idempotencyGuard,
  validate({ body: createTransferSchema }),
  createTransferController
);
transactionsRouter.patch(
  '/:id',
  validate({ body: updateTransactionSchema }),
  updateTransactionController
);
transactionsRouter.delete('/:id', deleteTransactionController);
