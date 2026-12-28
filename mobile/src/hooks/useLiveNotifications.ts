import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { formatBdtFromPaisa } from '@finlo/shared';
import type { RootState } from '../store';
import { useGetMonthlyChargeUsageQuery } from '../store/ledgerApi';
import { useGetBudgetsQuery, useGetDashboardQuery } from '../store/phase3Api';

export interface LiveNotificationItem {
  id: string;
  severity: 'warning' | 'danger' | 'info';
  title: string;
  body: string;
  route: string;
  params?: Record<string, string>;
}

export function useLiveNotifications(): LiveNotificationItem[] {
  const authStatus = useSelector((state: RootState) => state.auth.status);
  const skip = authStatus !== 'authenticated';

  const { data: dashRes } = useGetDashboardQuery(undefined, { skip });
  const { data: usageRes } = useGetMonthlyChargeUsageQuery(undefined, { skip });
  const { data: budgetsRes } = useGetBudgetsQuery(undefined, { skip });

  return useMemo(() => {
    const items: LiveNotificationItem[] = [];
    const dash = dashRes?.data;
    const usage = usageRes?.data;
    const budgets = budgetsRes?.data.budgets ?? [];

    if (dash?.activeGraceMonth) {
      items.push({
        id: `grace-${dash.activeGraceMonth.yearMonth}`,
        severity: 'warning',
        title: `${dash.activeGraceMonth.yearMonth} grace window closing`,
        body: `Locks permanently in ${dash.activeGraceMonth.hoursRemaining}h. Review or fix any missed entries now.`,
        route: '/(modals)/month-detail',
        params: { yearMonth: dash.activeGraceMonth.yearMonth },
      });
    }

    if (usage && usage.bkashPriyoQuotaPaisa > 0) {
      const ratio = usage.bkashPriyoUsedPaisa / usage.bkashPriyoQuotaPaisa;
      if (ratio >= 0.8) {
        items.push({
          id: `bkash-priyo-${usage.yearMonth}`,
          severity: ratio >= 1 ? 'danger' : 'warning',
          title:
            ratio >= 1
              ? 'bKash Priyo monthly limit reached'
              : 'bKash Priyo quota almost full',
          body: `Used ${formatBdtFromPaisa(usage.bkashPriyoUsedPaisa)} of ${formatBdtFromPaisa(usage.bkashPriyoQuotaPaisa)}. Excess cash-outs use Normal Agent rate (18.50/1k).`,
          route: '/(settings)/charges',
        });
      }
    }

    if (usage && usage.npsbOtherAtmUsedCount >= usage.npsbOtherAtmTier1Limit - 1) {
      const exceeded = usage.npsbOtherAtmUsedCount >= usage.npsbOtherAtmTier1Limit;
      items.push({
        id: `npsb-atm-${usage.yearMonth}`,
        severity: exceeded ? 'warning' : 'info',
        title: exceeded
          ? 'Other-bank ATM discounted tier used'
          : '1 discounted other-bank ATM withdrawal left',
        body: `${usage.npsbOtherAtmUsedCount} of ${usage.npsbOtherAtmTier1Limit} withdrawals at 15 BDT used this month. Further withdrawals cost 30 BDT.`,
        route: '/(settings)/charges',
      });
    }

    for (const b of budgets) {
      if (b.percentUsed >= 80) {
        items.push({
          id: `budget-${b.id}`,
          severity: b.percentUsed >= 100 ? 'danger' : 'warning',
          title:
            b.percentUsed >= 100
              ? `${b.categoryName ?? 'Monthly'} budget exceeded`
              : `${b.categoryName ?? 'Monthly'} budget at ${b.percentUsed}%`,
          body: `Spent ${formatBdtFromPaisa(b.spentPaisa)} of ${formatBdtFromPaisa(b.limitPaisa)}.`,
          route: '/(settings)/budgets',
        });
      }
    }

    return items;
  }, [dashRes, usageRes, budgetsRes]);
}
