import type {
  ApiSuccessResponse,
  CategoryDto,
  ChargeRuleDto,
  CreateExpenseInput,
  CreateIncomeInput,
  CreateTransferInput,
  CreateWalletInput,
  IncomeSourceDto,
  ListTransactionsQuery,
  MonthlyChargeUsageDto,
  OnboardingInitInput,
  RepeatSuggestionDto,
  TransactionDto,
  UpdateTransactionInput,
  WalletDto,
} from '@finlo/shared';
import { baseApi } from './api';

function buildIdempotencyKey(): string {
  return `finlo-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export const ledgerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getWallets: builder.query<ApiSuccessResponse<{ wallets: WalletDto[] }>, void>({
      query: () => '/wallets',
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
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
              draft.data.items.unshift(data.data.transaction);
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Wallets', 'Transactions', 'Months'],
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
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
              draft.data.items.unshift(data.data.transaction);
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Wallets', 'Transactions', 'Months'],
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
          dispatch(
            ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
              if (data.data.chargeExpense) {
                draft.data.items.unshift(data.data.chargeExpense);
              }
              draft.data.items.unshift(data.data.transfer);
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Wallets', 'Transactions', 'Months', 'Charges'],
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
          dispatch(
            ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
              const idx = draft.data.items.findIndex((item) => item.id === id);
              if (idx !== -1) {
                draft.data.items[idx] = data.data.transaction;
              }
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Wallets', 'Transactions', 'Months', 'Charges'],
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
        const patch = dispatch(
          ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
            draft.data.items = draft.data.items.filter((item) => item.id !== id);
          })
        );
        try {
          const { data } = await queryFulfilled;
          const linkedId = data.data.deletedLinkedChargeId;
          if (linkedId) {
            dispatch(
              ledgerApi.util.updateQueryData('getTransactions', { limit: 50 }, (draft) => {
                draft.data.items = draft.data.items.filter((item) => item.id !== linkedId);
              })
            );
          }
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: ['Wallets', 'Transactions', 'Months', 'Charges'],
    }),
  }),
});

export const {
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
