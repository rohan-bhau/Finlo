import type {
  ApiSuccessResponse,
  BudgetWithSpendDto,
  CategoryDto,
  ChangePasswordInput,
  ChargeRuleDto,
  CreateCategoryInput,
  CreateIncomeSourceInput,
  DashboardSummaryDto,
  DeleteAccountInput,
  ExportQueryInput,
  IncomeSourceDto,
  MonthCardDto,
  MonthDetailDto,
  ProfileDto,
  SessionInfoDto,
  UpdateCategoryInput,
  UpdateChargeRuleInput,
  UpdateProfileInput,
  UpdateWalletInput,
  UpsertBudgetInput,
  WalletDto,
} from '@finlo/shared';
import { baseApi } from './api';

export const phase3Api = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDashboard: builder.query<ApiSuccessResponse<DashboardSummaryDto>, void>({
      query: () => '/months/current/dashboard',
      providesTags: ['Months', 'Wallets', 'Transactions'],
    }),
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
    getSessions: builder.query<ApiSuccessResponse<{ sessions: SessionInfoDto[] }>, void>({
      query: () => '/profile/sessions',
      providesTags: ['Session'],
    }),
    revokeSession: builder.mutation<ApiSuccessResponse<{ revoked: true }>, string>({
      query: (id) => ({
        url: `/profile/sessions/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Session'],
    }),
    revokeOtherSessions: builder.mutation<ApiSuccessResponse<{ revokedCount: number }>, void>({
      query: () => ({
        url: '/profile/sessions',
        method: 'DELETE',
      }),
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
    updateWallet: builder.mutation<
      ApiSuccessResponse<{ wallet: WalletDto }>,
      { id: string; body: UpdateWalletInput }
    >({
      query: ({ id, body }) => ({
        url: `/wallets/${id}`,
        method: 'PATCH',
        body,
      }),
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

export const {
  useGetDashboardQuery,
  useGetMonthCardsQuery,
  useGetMonthDetailQuery,
  useGetBudgetsQuery,
  useUpsertBudgetMutation,
  useGetProfileQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useGetSessionsQuery,
  useRevokeSessionMutation,
  useRevokeOtherSessionsMutation,
  useDeleteAccountMutation,
  useLazyExportLedgerDataQuery,
  useUpdateWalletMutation,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useCreateIncomeSourceMutation,
  useUpdateChargeRuleMutation,
  useResetChargeRulesMutation,
} = phase3Api;
