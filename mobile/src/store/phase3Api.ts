import type {
  ApiSuccessResponse,
  BudgetWithSpendDto,
  CategoryDto,
  ChangePasswordInput,
  ChargeRuleDto,
  CreateCategoryInput,
  CreateIncomeSourceInput,
  DeleteAccountInput,
  ExportQueryInput,
  IncomeSourceDto,
  MonthCardDto,
  MonthDetailDto,
  ProfileDto,
  SessionInfoDto,
  SetPasswordInput,
  UpdateCategoryInput,
  UpdateChargeRuleInput,
  UpdateProfileInput,
  UpdateWalletInput,
  UpsertBudgetInput,
  WalletDto,
} from '@finlo/shared';
import { baseApi } from './api';
import { ledgerApi } from './ledgerApi';

export const phase3Api = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMonthCards: builder.query<ApiSuccessResponse<{ months: MonthCardDto[] }>, void>({
      query: () => '/months',
      providesTags: ['Months', 'Transactions'],
    }),
    getMonthDetail: builder.query<ApiSuccessResponse<MonthDetailDto>, string>({
      query: (yearMonth) => `/months/${yearMonth}`,
      providesTags: ['Months', 'Transactions', 'Wallets'],
    }),
    getBudgets: builder.query<
      ApiSuccessResponse<{ yearMonth: string; budgets: BudgetWithSpendDto[] }>,
      string | void
    >({
      query: (yearMonth) => ({
        url: '/budgets',
        params: yearMonth ? { yearMonth } : undefined,
      }),
      providesTags: ['Budgets', 'Transactions'],
    }),
    upsertBudget: builder.mutation<
      ApiSuccessResponse<{ budget: BudgetWithSpendDto }>,
      UpsertBudgetInput
    >({
      query: (body) => ({
        url: '/budgets',
        method: 'PUT',
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const updated = data.data.budget;
          dispatch(
            phase3Api.util.updateQueryData('getBudgets', undefined, (draft) => {
              const idx = draft.data.budgets.findIndex((b) => b.id === updated.id);
              if (idx !== -1) {
                draft.data.budgets[idx] = updated;
              } else {
                draft.data.budgets.push(updated);
              }
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Budgets'],
    }),
    getProfile: builder.query<ApiSuccessResponse<{ profile: ProfileDto }>, void>({
      query: () => '/profile',
      providesTags: ['Session'],
    }),
    updateProfile: builder.mutation<
      ApiSuccessResponse<{ profile: ProfileDto }>,
      UpdateProfileInput
    >({
      query: (body) => ({
        url: '/profile',
        method: 'PATCH',
        body,
      }),
      async onQueryStarted(body, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          phase3Api.util.updateQueryData('getProfile', undefined, (draft) => {
            if (body.name !== undefined) draft.data.profile.name = body.name;
            if (body.timezone !== undefined) draft.data.profile.timezone = body.timezone;
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: ['Session', 'Months'],
    }),
    changePassword: builder.mutation<
      ApiSuccessResponse<{ changed: true; revokedOtherSessions: number }>,
      ChangePasswordInput
    >({
      query: (body) => ({
        url: '/profile/change-password',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Session'],
    }),
    setPassword: builder.mutation<ApiSuccessResponse<{ set: true }>, SetPasswordInput>({
      query: (body) => ({
        url: '/profile/set-password',
        method: 'POST',
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(
            phase3Api.util.updateQueryData('getProfile', undefined, (draft) => {
              draft.data.profile.hasPassword = true;
              if (!draft.data.profile.providers.includes('credential')) {
                draft.data.profile.providers.push('credential');
              }
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Session'],
    }),
    getSessions: builder.query<ApiSuccessResponse<{ sessions: SessionInfoDto[] }>, void>({
      query: () => '/profile/sessions',
      providesTags: ['Session'],
    }),
    revokeSession: builder.mutation<ApiSuccessResponse<{ revoked: true }>, string>({
      query: (id) => ({
        url: `/profile/sessions/${id}`,
        method: 'DELETE',
      }),
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          phase3Api.util.updateQueryData('getSessions', undefined, (draft) => {
            draft.data.sessions = draft.data.sessions.filter((s) => s.id !== id);
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: ['Session'],
    }),
    revokeOtherSessions: builder.mutation<ApiSuccessResponse<{ revokedCount: number }>, void>({
      query: () => ({
        url: '/profile/sessions',
        method: 'DELETE',
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          phase3Api.util.updateQueryData('getSessions', undefined, (draft) => {
            draft.data.sessions = draft.data.sessions.filter((s) => s.isCurrent);
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: ['Session'],
    }),
    deleteAccount: builder.mutation<ApiSuccessResponse<{ deleted: true }>, DeleteAccountInput>({
      query: (body) => ({
        url: '/profile',
        method: 'DELETE',
        body,
      }),
    }),
    exportLedgerData: builder.query<
      ApiSuccessResponse<{ filename: string; contentType: string; content: string }>,
      ExportQueryInput
    >({
      query: (params) => ({
        url: '/profile/export',
        params,
      }),
    }),
    createExportTicket: builder.mutation<
      ApiSuccessResponse<{ ticket: string; filename: string; downloadPath: string }>,
      ExportQueryInput
    >({
      query: (body) => ({
        url: '/profile/export-ticket',
        method: 'POST',
        body,
      }),
    }),
    updateWallet: builder.mutation<
      ApiSuccessResponse<{ wallet: WalletDto }>,
      { id: string; body: UpdateWalletInput }
    >({
      query: ({ id, body }) => ({
        url: `/wallets/${id}`,
        method: 'PATCH',
        body,
      }),
      async onQueryStarted({ id, body }, { dispatch, queryFulfilled }) {
        const patchWallets = dispatch(
          ledgerApi.util.updateQueryData('getWallets', undefined, (draft) => {
            if (body.isArchived === true) {
              draft.data.wallets = draft.data.wallets.filter((item) => item.id !== id);
              return;
            }
            const w = draft.data.wallets.find((item) => item.id === id);
            if (w) {
              if (body.name !== undefined) w.name = body.name;
              if (body.isArchived !== undefined) w.isArchived = body.isArchived;
            }
          })
        );
        const patchDashboard = dispatch(
          ledgerApi.util.updateQueryData('getDashboard', undefined, (draft) => {
            if (body.isArchived === true) {
              draft.data.wallets = draft.data.wallets.filter((item) => item.id !== id);
              return;
            }
            const w = draft.data.wallets.find((item) => item.id === id);
            if (w && body.name !== undefined) {
              w.name = body.name;
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patchWallets.undo();
          patchDashboard.undo();
        }
      },
      invalidatesTags: ['Wallets', 'Months'],
    }),
    createCategory: builder.mutation<
      ApiSuccessResponse<{ category: CategoryDto }>,
      CreateCategoryInput
    >({
      query: (body) => ({
        url: '/categories',
        method: 'POST',
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            ledgerApi.util.updateQueryData('getCategories', undefined, (draft) => {
              draft.data.categories.push(data.data.category);
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Categories'],
    }),
    updateCategory: builder.mutation<
      ApiSuccessResponse<{ category: CategoryDto }>,
      { id: string; body: UpdateCategoryInput }
    >({
      query: ({ id, body }) => ({
        url: `/categories/${id}`,
        method: 'PATCH',
        body,
      }),
      async onQueryStarted({ id, body }, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          ledgerApi.util.updateQueryData('getCategories', undefined, (draft) => {
            const cat = draft.data.categories.find((c) => c.id === id);
            if (cat) {
              if (body.name !== undefined) cat.name = body.name;
              if (body.presetDescriptions !== undefined) {
                cat.presetDescriptions = body.presetDescriptions;
              }
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: ['Categories'],
    }),
    createIncomeSource: builder.mutation<
      ApiSuccessResponse<{ source: IncomeSourceDto }>,
      CreateIncomeSourceInput
    >({
      query: (body) => ({
        url: '/income-sources',
        method: 'POST',
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            ledgerApi.util.updateQueryData('getIncomeSources', undefined, (draft) => {
              draft.data.sources.push(data.data.source);
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Categories'],
    }),
    updateChargeRule: builder.mutation<
      ApiSuccessResponse<{ rule: ChargeRuleDto }>,
      { id: string; body: UpdateChargeRuleInput }
    >({
      query: ({ id, body }) => ({
        url: `/charges/rules/${id}`,
        method: 'PATCH',
        body,
      }),
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            ledgerApi.util.updateQueryData('getChargeRules', undefined, (draft) => {
              const idx = draft.data.rules.findIndex((r) => r.id === id);
              if (idx !== -1) {
                draft.data.rules[idx] = data.data.rule;
              }
            })
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: ['Charges'],
    }),
    resetChargeRules: builder.mutation<ApiSuccessResponse<{ rules: ChargeRuleDto[] }>, void>({
      query: () => ({
        url: '/charges/rules/reset',
        method: 'POST',
      }),
      invalidatesTags: ['Charges'],
    }),
  }),
});

export { useGetDashboardQuery } from './ledgerApi';

export const {
  useGetMonthCardsQuery,
  useGetMonthDetailQuery,
  useGetBudgetsQuery,
  useUpsertBudgetMutation,
  useGetProfileQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useSetPasswordMutation,
  useGetSessionsQuery,
  useRevokeSessionMutation,
  useRevokeOtherSessionsMutation,
  useDeleteAccountMutation,
  useLazyExportLedgerDataQuery,
  useCreateExportTicketMutation,
  useUpdateWalletMutation,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useCreateIncomeSourceMutation,
  useUpdateChargeRuleMutation,
  useResetChargeRulesMutation,
} = phase3Api;
