import {
  computeSafeDailySpendPaisa,
  type ApiSuccessResponse,
  type CategoryDto,
  type ChargeRuleDto,
  type CreateExpenseInput,
  type CreateIncomeInput,
  type CreateTransferInput,
  type CreateWalletInput,
  type DashboardSummaryDto,
  type IncomeSourceDto,
  type ListTransactionsQuery,
  type MonthlyChargeUsageDto,
  type OnboardingInitInput,
  type RepeatSuggestionDto,
  type TransactionDto,
  type UpdateTransactionInput,
  type WalletDto,
} from '@finlo/shared';
import { baseApi } from './api';
import {
  saveDashboardSnapshot,
  saveTransactionsSnapshot,
  saveWalletsSnapshot,
} from '../lib/ledgerSnapshotCache';

function buildIdempotencyKey(): string {
  return `finlo-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export const ledgerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDashboard: builder.query<ApiSuccessResponse<DashboardSummaryDto>, void>({
      query: () => '/months/current/dashboard',
      async onQueryStarted(_arg, { queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          saveDashboardSnapshot(data);
        } catch {
          // Ignore snapshot write on failure
        }
      },
      providesTags: ['Months', 'Wallets', 'Transactions'],
    }),
    getWallets: builder.query<ApiSuccessResponse<{ wallets: WalletDto[] }>, void>({
      query: () => '/wallets',
      async onQueryStarted(_arg, { queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          saveWalletsSnapshot(data);
        } catch {
          // Ignore snapshot write on failure
        }
      },
      providesTags: ['Wallets'],
    }),
    createWallet: builder.mutation<ApiSuccessResponse<{ wallet: WalletDto }>, CreateWalletInput>({
      query: (body) => ({
        url: '/wallets',
        method: 'POST',
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            ledgerApi.util.updateQueryData('getWallets', undefined, (draft) => {
              draft.data.wallets.push(data.data.wallet);
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Wallets', 'Months'],
    }),
    completeOnboarding: builder.mutation<
      ApiSuccessResponse<{ wallets: WalletDto[]; timezone: string }>,
      OnboardingInitInput
    >({
      query: (body) => ({
        url: '/wallets/onboarding-init',
        method: 'POST',
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const nextWallets = data.data.wallets;
          dispatch(
            ledgerApi.util.updateQueryData('getWallets', undefined, (draft) => {
              draft.data.wallets = nextWallets;
            })
          );
          saveWalletsSnapshot({ success: true, data: { wallets: nextWallets } });
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Wallets', 'Session', 'Months'],
    }),
    getCategories: builder.query<ApiSuccessResponse<{ categories: CategoryDto[] }>, void>({
      query: () => '/categories',
      providesTags: ['Categories'],
    }),
    getIncomeSources: builder.query<ApiSuccessResponse<{ sources: IncomeSourceDto[] }>, void>({
      query: () => '/income-sources',
      providesTags: ['Categories'],
    }),
    getChargeRules: builder.query<ApiSuccessResponse<{ rules: ChargeRuleDto[] }>, void>({
      query: () => '/charges/rules',
      providesTags: ['Charges'],
    }),
    getMonthlyChargeUsage: builder.query<ApiSuccessResponse<MonthlyChargeUsageDto>, void>({
      query: () => '/charges/monthly-usage',
      providesTags: ['Charges', 'Transactions'],
    }),
    getRepeatSuggestions: builder.query<
      ApiSuccessResponse<{ suggestions: RepeatSuggestionDto[] }>,
      void
    >({
      query: () => '/transactions/suggestions',
      providesTags: ['Transactions'],
    }),
    getTransactions: builder.query<
      ApiSuccessResponse<{ items: TransactionDto[]; nextCursor: string | null }>,
      Partial<ListTransactionsQuery>
    >({
      query: (params) => ({
        url: '/transactions',
        params,
      }),
      async onQueryStarted(arg, { queryFulfilled }) {
        if (arg.limit === 50 && !arg.type && !arg.walletId && !arg.search) {
          try {
            const { data } = await queryFulfilled;
            saveTransactionsSnapshot(data);
          } catch {
            // Ignore snapshot write on failure
          }
        }
      },
      providesTags: ['Transactions'],
    }),
    createIncome: builder.mutation<
      ApiSuccessResponse<{ transaction: TransactionDto }>,
      CreateIncomeInput
    >({
      query: (body) => ({
        url: '/transactions/income',
        method: 'POST',
        headers: { 'Idempotency-Key': buildIdempotencyKey() },
        body,
      }),
      async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
        const tempId = `optimistic-inc-${Date.now()}`;
        const cachedWallets = ledgerApi.endpoints.getWallets.select(undefined)(getState() as never)
          ?.data?.data.wallets;
        const walletName =
          cachedWallets?.find((w) => w.id === arg.walletId)?.name ?? 'Wallet';
        const optimisticTx: TransactionDto = {
          id: tempId,
          monthLedgerId: '',
          yearMonth: new Date().toISOString().slice(0, 7),
          type: 'INCOME',
          amountPaisa: arg.amountPaisa,
          walletId: arg.walletId,
          walletName,
          toWalletId: null,
          toWalletName: null,
          categoryId: null,
          categoryName: null,
          categoryIcon: null,
          incomeSourceId: arg.incomeSourceId ?? null,
          incomeSourceName: null,
          description: arg.description,
          linkedTransferId: null,
          chargeProvider: null,
          chargeMode: null,
          createdVia: 'MANUAL',
          occurredAt: arg.occurredAt ?? new Date().toISOString(),
        };

        const patches = [
          dispatch(
            ledgerApi.util.updateQueryData('getWallets', undefined, (draft) => {
              const w = draft.data.wallets.find((item) => item.id === arg.walletId);
              if (w) w.balancePaisa += arg.amountPaisa;
            })
          ),
          dispatch(
            ledgerApi.util.updateQueryData('getDashboard', undefined, (draft) => {
              const s = draft.data;
              s.totalAvailablePaisa += arg.amountPaisa;
              s.totalReceivedPaisa += arg.amountPaisa;
              s.safeDailySpendPaisa = computeSafeDailySpendPaisa(
                s.totalAvailablePaisa,
                s.remainingDaysInMonth
              );
              const w = s.wallets.find((item) => item.id === arg.walletId);
              if (w) w.balancePaisa += arg.amountPaisa;
              s.recentTransactions.unshift({
                ...optimisticTx,
                yearMonth: s.yearMonth,
                walletName: w?.name ?? walletName,
              });
              s.recentTransactions = s.recentTransactions.slice(0, 5);
            })
          ),
          dispatch(
            ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
              draft.data.items.unshift(optimisticTx);
            })
          ),
        ];

        try {
          const { data } = await queryFulfilled;
          const saved = data.data.transaction;
          dispatch(
            ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
              const idx = draft.data.items.findIndex((t) => t.id === tempId);
              if (idx !== -1) {
                draft.data.items[idx] = saved;
              } else if (!draft.data.items.some((t) => t.id === saved.id)) {
                draft.data.items.unshift(saved);
              }
            })
          );
          dispatch(
            ledgerApi.util.updateQueryData('getDashboard', undefined, (draft) => {
              const idx = draft.data.recentTransactions.findIndex((t) => t.id === tempId);
              if (idx !== -1) {
                draft.data.recentTransactions[idx] = saved;
              } else if (!draft.data.recentTransactions.some((t) => t.id === saved.id)) {
                draft.data.recentTransactions.unshift(saved);
                draft.data.recentTransactions = draft.data.recentTransactions.slice(0, 5);
              }
            })
          );
        } catch {
          patches.forEach((p) => p.undo());
        }
      },
      invalidatesTags: ['Wallets', 'Transactions', 'Months', 'Budgets'],
    }),
    createExpense: builder.mutation<
      ApiSuccessResponse<{ transaction: TransactionDto }>,
      CreateExpenseInput
    >({
      query: (body) => ({
        url: '/transactions/expense',
        method: 'POST',
        headers: { 'Idempotency-Key': buildIdempotencyKey() },
        body,
      }),
      async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
        const tempId = `optimistic-exp-${Date.now()}`;
        const state = getState() as never;
        const cachedWallets = ledgerApi.endpoints.getWallets.select(undefined)(state)
          ?.data?.data.wallets;
        const cachedCategories = ledgerApi.endpoints.getCategories.select(undefined)(state)
          ?.data?.data.categories;
        const walletName =
          cachedWallets?.find((w) => w.id === arg.walletId)?.name ?? 'Wallet';
        const cat = cachedCategories?.find((c) => c.id === arg.categoryId);

        const optimisticTx: TransactionDto = {
          id: tempId,
          monthLedgerId: '',
          yearMonth: new Date().toISOString().slice(0, 7),
          type: 'EXPENSE',
          amountPaisa: arg.amountPaisa,
          walletId: arg.walletId,
          walletName,
          toWalletId: null,
          toWalletName: null,
          categoryId: arg.categoryId,
          categoryName: cat?.name ?? null,
          categoryIcon: cat?.icon ?? null,
          incomeSourceId: null,
          incomeSourceName: null,
          description: arg.description,
          linkedTransferId: null,
          chargeProvider: null,
          chargeMode: null,
          createdVia: arg.createdVia ?? 'MANUAL',
          occurredAt: arg.occurredAt ?? new Date().toISOString(),
        };

        const patches = [
          dispatch(
            ledgerApi.util.updateQueryData('getWallets', undefined, (draft) => {
              const w = draft.data.wallets.find((item) => item.id === arg.walletId);
              if (w) w.balancePaisa -= arg.amountPaisa;
            })
          ),
          dispatch(
            ledgerApi.util.updateQueryData('getDashboard', undefined, (draft) => {
              const s = draft.data;
              s.totalAvailablePaisa -= arg.amountPaisa;
              s.totalSpentPaisa += arg.amountPaisa;
              s.safeDailySpendPaisa = computeSafeDailySpendPaisa(
                s.totalAvailablePaisa,
                s.remainingDaysInMonth
              );
              const w = s.wallets.find((item) => item.id === arg.walletId);
              if (w) w.balancePaisa -= arg.amountPaisa;
              s.recentTransactions.unshift({
                ...optimisticTx,
                yearMonth: s.yearMonth,
                walletName: w?.name ?? walletName,
              });
              s.recentTransactions = s.recentTransactions.slice(0, 5);
            })
          ),
          dispatch(
            ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
              draft.data.items.unshift(optimisticTx);
            })
          ),
        ];

        try {
          const { data } = await queryFulfilled;
          const saved = data.data.transaction;
          dispatch(
            ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
              const idx = draft.data.items.findIndex((t) => t.id === tempId);
              if (idx !== -1) {
                draft.data.items[idx] = saved;
              } else if (!draft.data.items.some((t) => t.id === saved.id)) {
                draft.data.items.unshift(saved);
              }
            })
          );
          dispatch(
            ledgerApi.util.updateQueryData('getDashboard', undefined, (draft) => {
              const idx = draft.data.recentTransactions.findIndex((t) => t.id === tempId);
              if (idx !== -1) {
                draft.data.recentTransactions[idx] = saved;
              } else if (!draft.data.recentTransactions.some((t) => t.id === saved.id)) {
                draft.data.recentTransactions.unshift(saved);
                draft.data.recentTransactions = draft.data.recentTransactions.slice(0, 5);
              }
            })
          );
        } catch {
          patches.forEach((p) => p.undo());
        }
      },
      invalidatesTags: ['Wallets', 'Transactions', 'Months', 'Budgets'],
    }),
    createTransfer: builder.mutation<
      ApiSuccessResponse<{ transfer: TransactionDto; chargeExpense: TransactionDto | null }>,
      CreateTransferInput
    >({
      query: (body) => ({
        url: '/transactions/transfer',
        method: 'POST',
        headers: { 'Idempotency-Key': buildIdempotencyKey() },
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const { transfer, chargeExpense } = data.data;
          const chargePaisa = chargeExpense?.amountPaisa ?? 0;

          dispatch(
            ledgerApi.util.updateQueryData('getWallets', undefined, (draft) => {
              const fromW = draft.data.wallets.find((w) => w.id === transfer.walletId);
              const toW = draft.data.wallets.find((w) => w.id === transfer.toWalletId);
              if (fromW) fromW.balancePaisa -= transfer.amountPaisa + chargePaisa;
              if (toW) toW.balancePaisa += transfer.amountPaisa;
            })
          );
          dispatch(
            ledgerApi.util.updateQueryData('getDashboard', undefined, (draft) => {
              const s = draft.data;
              s.totalAvailablePaisa -= chargePaisa;
              s.totalSpentPaisa += chargePaisa;
              s.safeDailySpendPaisa = computeSafeDailySpendPaisa(
                s.totalAvailablePaisa,
                s.remainingDaysInMonth
              );
              const fromW = s.wallets.find((w) => w.id === transfer.walletId);
              const toW = s.wallets.find((w) => w.id === transfer.toWalletId);
              if (fromW) fromW.balancePaisa -= transfer.amountPaisa + chargePaisa;
              if (toW) toW.balancePaisa += transfer.amountPaisa;
              if (chargeExpense) s.recentTransactions.unshift(chargeExpense);
              s.recentTransactions.unshift(transfer);
              s.recentTransactions = s.recentTransactions.slice(0, 5);
            })
          );
          dispatch(
            ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
              if (chargeExpense) draft.data.items.unshift(chargeExpense);
              draft.data.items.unshift(transfer);
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Wallets', 'Transactions', 'Months', 'Charges', 'Budgets'],
    }),
    updateTransaction: builder.mutation<
      ApiSuccessResponse<{ transaction: TransactionDto }>,
      { id: string; body: UpdateTransactionInput }
    >({
      query: ({ id, body }) => ({
        url: `/transactions/${id}`,
        method: 'PATCH',
        body,
      }),
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const updated = data.data.transaction;
          dispatch(
            ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
              const idx = draft.data.items.findIndex((item) => item.id === id);
              if (idx !== -1) draft.data.items[idx] = updated;
            })
          );
          dispatch(
            ledgerApi.util.updateQueryData('getDashboard', undefined, (draft) => {
              const idx = draft.data.recentTransactions.findIndex((item) => item.id === id);
              if (idx !== -1) draft.data.recentTransactions[idx] = updated;
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Wallets', 'Transactions', 'Months', 'Charges', 'Budgets'],
    }),
    deleteTransaction: builder.mutation<
      ApiSuccessResponse<{ deletedId: string; deletedLinkedChargeId: string | null }>,
      string
    >({
      query: (id) => ({
        url: `/transactions/${id}`,
        method: 'DELETE',
      }),
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        const patches = [
          dispatch(
            ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
              draft.data.items = draft.data.items.filter((item) => item.id !== id);
            })
          ),
          dispatch(
            ledgerApi.util.updateQueryData('getDashboard', undefined, (draft) => {
              const s = draft.data;
              const target = s.recentTransactions.find((t) => t.id === id);
              if (target) {
                if (target.type === 'EXPENSE') {
                  s.totalAvailablePaisa += target.amountPaisa;
                  s.totalSpentPaisa = Math.max(0, s.totalSpentPaisa - target.amountPaisa);
                  const w = s.wallets.find((item) => item.id === target.walletId);
                  if (w) w.balancePaisa += target.amountPaisa;
                } else if (target.type === 'INCOME') {
                  s.totalAvailablePaisa -= target.amountPaisa;
                  s.totalReceivedPaisa = Math.max(0, s.totalReceivedPaisa - target.amountPaisa);
                  const w = s.wallets.find((item) => item.id === target.walletId);
                  if (w) w.balancePaisa -= target.amountPaisa;
                }
                s.safeDailySpendPaisa = computeSafeDailySpendPaisa(
                  s.totalAvailablePaisa,
                  s.remainingDaysInMonth
                );
              }
              s.recentTransactions = s.recentTransactions.filter((t) => t.id !== id);
            })
          ),
        ];

        try {
          const { data } = await queryFulfilled;
          const linkedId = data.data.deletedLinkedChargeId;
          if (linkedId) {
            dispatch(
              ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
                draft.data.items = draft.data.items.filter((item) => item.id !== linkedId);
              })
            );
            dispatch(
              ledgerApi.util.updateQueryData('getDashboard', undefined, (draft) => {
                draft.data.recentTransactions = draft.data.recentTransactions.filter(
                  (t) => t.id !== linkedId
                );
              })
            );
          }
        } catch {
          patches.forEach((p) => p.undo());
        }
      },
      invalidatesTags: ['Wallets', 'Transactions', 'Months', 'Charges', 'Budgets'],
    }),
  }),
});

export const {
  useGetDashboardQuery,
  useGetWalletsQuery,
  useCreateWalletMutation,
  useCompleteOnboardingMutation,
  useGetCategoriesQuery,
  useGetIncomeSourcesQuery,
  useGetChargeRulesQuery,
  useGetMonthlyChargeUsageQuery,
  useGetRepeatSuggestionsQuery,
  useGetTransactionsQuery,
  useCreateIncomeMutation,
  useCreateExpenseMutation,
  useCreateTransferMutation,
  useUpdateTransactionMutation,
  useDeleteTransactionMutation,
} = ledgerApi;
