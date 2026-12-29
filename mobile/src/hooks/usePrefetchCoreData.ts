import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../store';
import { aiApi } from '../store/aiApi';
import { hawlatApi } from '../store/hawlatApi';
import { ledgerApi } from '../store/ledgerApi';
import { phase3Api } from '../store/phase3Api';

export function usePrefetchCoreData(): void {
  const dispatch = useDispatch<AppDispatch>();
  const status = useSelector((state: RootState) => state.auth.status);
  const hasPrefetched = useRef(false);

  useEffect(() => {
    if (status !== 'authenticated') {
      hasPrefetched.current = false;
      return;
    }

    if (hasPrefetched.current) {
      return;
    }
    hasPrefetched.current = true;

    const opts = { ifOlderThan: 600 };

    dispatch(ledgerApi.util.prefetch('getDashboard', undefined, opts));
    dispatch(ledgerApi.util.prefetch('getWallets', undefined, opts));
    dispatch(ledgerApi.util.prefetch('getTransactions', { limit: 50 }, opts));
    dispatch(phase3Api.util.prefetch('getMonthCards', undefined, opts));
    dispatch(ledgerApi.util.prefetch('getCategories', undefined, opts));
    dispatch(ledgerApi.util.prefetch('getIncomeSources', undefined, opts));
    dispatch(ledgerApi.util.prefetch('getChargeRules', undefined, opts));
    dispatch(ledgerApi.util.prefetch('getMonthlyChargeUsage', undefined, opts));
    dispatch(ledgerApi.util.prefetch('getRepeatSuggestions', undefined, opts));
    dispatch(phase3Api.util.prefetch('getBudgets', undefined, opts));
    dispatch(phase3Api.util.prefetch('getProfile', undefined, opts));
    dispatch(phase3Api.util.prefetch('getSessions', undefined, opts));
    dispatch(aiApi.util.prefetch('getAiInsights', undefined, opts));
    dispatch(hawlatApi.util.prefetch('getHawlats', undefined, opts));
  }, [dispatch, status]);
}
