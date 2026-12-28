import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  variant: ToastVariant;
  message: string;
}

interface ToastState {
  current: ToastItem | null;
}

let nextToastId = 1;

const initialState: ToastState = {
  current: null,
};

const toastSlice = createSlice({
  name: 'toast',
  initialState,
  reducers: {
    showToast(
      state,
      action: PayloadAction<{ variant?: ToastVariant; message: string }>
    ) {
      state.current = {
        id: nextToastId++,
        variant: action.payload.variant ?? 'info',
        message: action.payload.message,
      };
    },
    hideToast(state, action: PayloadAction<number | undefined>) {
      if (action.payload === undefined || state.current?.id === action.payload) {
        state.current = null;
      }
    },
  },
});

export const { showToast, hideToast } = toastSlice.actions;
export const toastReducer = toastSlice.reducer;
