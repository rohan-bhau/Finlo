import {
  computeSafeDailySpendPaisa,
  type ApiSuccessResponse,
  type CreateHawlatInput,
  type HawlatDto,
  type HawlatSummaryDto,
  type SettleHawlatInput,
} from '@finlo/shared';
import { baseApi } from './api';
import { ledgerApi } from './ledgerApi';

export const hawlatApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getHawlats: builder.query<ApiSuccessResponse<HawlatSummaryDto>, void>({
      query: () => '/hawlats',
      providesTags: ['Hawlats'],
    }),
    createHawlat: builder.mutation<ApiSuccessResponse<{ hawlat: HawlatDto }>, CreateHawlatInput>({
      query: (body) => ({
        url: '/hawlats',
        method: 'POST',
        body,
      }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const delta = arg.direction === 'BORROWED' ? arg.amountPaisa : -arg.amountPaisa;
        const patches = [
          dispatch(
            ledgerApi.util.updateQueryData('getWallets', undefined, (draft) => {
              const w = draft.data.wallets.find((item) => item.id === arg.walletId);
              if (w) w.balancePaisa += delta;
            })
          ),
          dispatch(
            ledgerApi.util.updateQueryData('getDashboard', undefined, (draft) => {
              const s = draft.data;
              s.totalAvailablePaisa += delta;
              s.safeDailySpendPaisa = computeSafeDailySpendPaisa(
                s.totalAvailablePaisa,
                s.remainingDaysInMonth
              );
              const w = s.wallets.find((item) => item.id === arg.walletId);
              if (w) w.balancePaisa += delta;
            })
          ),
        ];
        try {
          await queryFulfilled;
        } catch {
          patches.forEach((p) => p.undo());
        }
      },
      invalidatesTags: ['Hawlats', 'Wallets', 'Months'],
    }),
    settleHawlat: builder.mutation<
      ApiSuccessResponse<{ hawlat: HawlatDto }>,
      { id: string; body: SettleHawlatInput }
    >({
      query: ({ id, body }) => ({
        url: `/hawlats/${id}/settle`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Hawlats', 'Wallets', 'Months'],
    }),
    deleteHawlat: builder.mutation<ApiSuccessResponse<{ deletedId: string }>, string>({
      query: (id) => ({
        url: `/hawlats/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Hawlats', 'Wallets', 'Months'],
    }),
  }),
});

export const {
  useGetHawlatsQuery,
  useCreateHawlatMutation,
  useSettleHawlatMutation,
  useDeleteHawlatMutation,
} = hawlatApi;
