import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthUserDto, OtpChallengeResponse } from '@finlo/shared';

export type AuthStatus = 'bootstrapping' | 'authenticated' | 'unauthenticated';

export interface AuthState {
  status: AuthStatus;
  user: AuthUserDto | null;
  pendingOtp: OtpChallengeResponse | null;
}

const initialState: AuthState = {
  status: 'bootstrapping',
  user: null,
  pendingOtp: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthenticated(state, action: PayloadAction<AuthUserDto>) {
      state.status = 'authenticated';
      state.user = action.payload;
      state.pendingOtp = null;
    },
    setUnauthenticated(state) {
      state.status = 'unauthenticated';
      state.user = null;
    },
    setPendingOtp(state, action: PayloadAction<OtpChallengeResponse | null>) {
      state.pendingOtp = action.payload;
    },
  },
});

export const { setAuthenticated, setUnauthenticated, setPendingOtp } = authSlice.actions;
export const authReducer = authSlice.reducer;
