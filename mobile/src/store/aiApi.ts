import type {
  AiChatRequest,
  AiChatResponseDto,
  AiInsightDto,
  AiTranscribeRequest,
  ApiSuccessResponse,
} from '@finlo/shared';
import { baseApi } from './api';

function buildIdempotencyKey(): string {
  return `finlo-ai-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export const aiApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    aiChat: builder.mutation<ApiSuccessResponse<AiChatResponseDto>, AiChatRequest>({
      query: (body) => ({
        url: '/ai/chat',
        method: 'POST',
        body,
      }),
    }),
    aiTranscribe: builder.mutation<
      ApiSuccessResponse<{ transcript: string }>,
      AiTranscribeRequest
    >({
      query: (body) => ({
        url: '/ai/transcribe',
        method: 'POST',
        body,
      }),
    }),
    getAiInsights: builder.query<ApiSuccessResponse<AiInsightDto>, void>({
      query: () => '/ai/insights',
      providesTags: ['Transactions', 'Months', 'Charges'],
    }),
    confirmAiDraft: builder.mutation<
      ApiSuccessResponse<{ draftId: string; status: 'CONFIRMED'; result: unknown }>,
      string
    >({
      query: (draftId) => ({
        url: `/ai/drafts/${draftId}/confirm`,
        method: 'POST',
        headers: { 'Idempotency-Key': buildIdempotencyKey() },
      }),
      invalidatesTags: ['Wallets', 'Transactions', 'Months', 'Charges', 'Budgets', 'Hawlats'],
    }),
    cancelAiDraft: builder.mutation<
      ApiSuccessResponse<{ draftId: string; status: 'CANCELLED' }>,
      string
    >({
      query: (draftId) => ({
        url: `/ai/drafts/${draftId}/cancel`,
        method: 'POST',
      }),
    }),
  }),
});

export const {
  useAiChatMutation,
  useAiTranscribeMutation,
  useGetAiInsightsQuery,
  useConfirmAiDraftMutation,
  useCancelAiDraftMutation,
} = aiApi;
