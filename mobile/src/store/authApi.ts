import type {
  ApiSuccessResponse,
  AuthSessionResponse,
  AuthUserDto,
  ForgotPasswordInput,
  GoogleNativeLoginInput,
  LoginInitInput,
  LoginVerifyOtpInput,
  OtpChallengeResponse,
  RegisterInput,
  ResendOtpInput,
  ResetPasswordInput,
} from '@finlo/shared';
import { baseApi } from './api';

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    register: builder.mutation<ApiSuccessResponse<OtpChallengeResponse>, RegisterInput>({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
        body,
      }),
    }),
    loginInit: builder.mutation<ApiSuccessResponse<OtpChallengeResponse>, LoginInitInput>({
      query: (body) => ({
        url: '/auth/login-init',
        method: 'POST',
        body,
      }),
    }),
    verifyLoginOtp: builder.mutation<ApiSuccessResponse<AuthSessionResponse>, LoginVerifyOtpInput>({
      query: (body) => ({
        url: '/auth/login-verify-otp',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Session'],
    }),
    resendOtp: builder.mutation<ApiSuccessResponse<OtpChallengeResponse>, ResendOtpInput>({
      query: (body) => ({
        url: '/auth/resend-otp',
        method: 'POST',
        body,
      }),
    }),
    forgotPassword: builder.mutation<ApiSuccessResponse<{ sent: true }>, ForgotPasswordInput>({
      query: (body) => ({
        url: '/auth/forgot-password',
        method: 'POST',
        body,
      }),
    }),
    resetPassword: builder.mutation<ApiSuccessResponse<{ reset: true }>, ResetPasswordInput>({
      query: (body) => ({
        url: '/auth/reset-password',
        method: 'POST',
        body,
      }),
    }),
    getSession: builder.query<ApiSuccessResponse<{ user: AuthUserDto }>, void>({
      query: () => '/auth/session',
      providesTags: ['Session'],
    }),
    logout: builder.mutation<ApiSuccessResponse<{ loggedOut: true }>, void>({
      query: () => ({
        url: '/auth/logout',
        method: 'POST',
      }),
    }),
    googleNativeLogin: builder.mutation<
      ApiSuccessResponse<AuthSessionResponse>,
      GoogleNativeLoginInput
    >({
      query: (body) => ({
        url: '/auth/google-native',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Session'],
    }),
  }),
});

export const {
  useRegisterMutation,
  useLoginInitMutation,
  useVerifyLoginOtpMutation,
  useResendOtpMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useLazyGetSessionQuery,
  useLogoutMutation,
  useGoogleNativeLoginMutation,
} = authApi;
