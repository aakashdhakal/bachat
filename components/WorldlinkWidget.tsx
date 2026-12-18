'use client';

import React from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardFooter } from '@/components/ui/card';
import { cn, maskCurrency } from '@/lib/utils';
import { RefreshCcw, AlertCircle, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';

export function WorldlinkWidget() {
  const { worldlinkSettings, worldlinkDataList, loadingWorldlink, worldlinkError, fetchWorldlinkData, isAmountHidden } = useBudget();

  const primaryWorldlink = worldlinkSettings;
  const worldlinkData = worldlinkDataList && worldlinkDataList.length > 0 ? worldlinkDataList[0] : null;

  if (!primaryWorldlink?.username) {
    return null;
  }

  const latestTx = (() => {
    const allTxs = [
      ...(worldlinkData?.transactions?.account_payment || []),
      ...(worldlinkData?.transactions?.online_payment || []),
      ...(Array.isArray(worldlinkData?.transactions) ? worldlinkData.transactions : [])
    ].sort((a: any, b: any) => {
      const timeA = new Date(a.date || a.transaction_date || a.created_at || 0).getTime();
      const timeB = new Date(b.date || b.transaction_date || b.created_at || 0).getTime();
      return timeB - timeA;
    });
    return allTxs[0];
  })();

  const isExpired = worldlinkData?.subscription && parseInt(worldlinkData.subscription.remaining_days) <= 0;
  const daysLeft = worldlinkData?.subscription ? parseInt(worldlinkData.subscription.remaining_days) : NaN;

  return (
    <Card className="justify-between">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Image unoptimized src="/logos/worldlink.png" alt="WorldLink" width={28} height={28} className="h-7 w-7 shrink-0 object-contain" />
          <h3 className="text-[15px] font-semibold text-zinc-900 dark:text-white">WorldLink internet</h3>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => fetchWorldlinkData(true)}
          disabled={loadingWorldlink}
          aria-label="Sync WorldLink"
          title="Sync now"
        >
          <RefreshCcw className={loadingWorldlink ? 'animate-spin' : ''} />
        </Button>
      </div>

      {worldlinkError ? (
        <div className="flex w-full items-start gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>{worldlinkError}</p>
        </div>
      ) : loadingWorldlink && !worldlinkData ? (
        <div className="space-y-2">
          <div className="h-3 w-20 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-7 w-32 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
        </div>
      ) : worldlinkData?.subscription ? (
        <>
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Time left</p>
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <span
                className={cn(
                  'text-2xl font-semibold tracking-tight tabular-nums',
                  isExpired ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-900 dark:text-white'
                )}
              >
                {worldlinkData.subscription.remaining_days}{' '}
                <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">
                  {daysLeft === 1 ? 'day' : 'days'}
                </span>
              </span>
              {isExpired ? (
                <Badge variant="destructive">Expired</Badge>
              ) : parseInt(worldlinkData.subscription.remaining_days) <= 7 ? (
                <Badge variant="warning">Expires soon</Badge>
              ) : (
                <Badge variant="primary">Active</Badge>
              )}
            </div>

            {latestTx && (
              <div className="mt-3 flex items-center justify-between text-[13px]">
                <span className="text-zinc-500 dark:text-zinc-400">Last paid {latestTx.date}</span>
                <span className="font-medium tabular-nums text-zinc-900 dark:text-white">
                  {maskCurrency(Number(latestTx.credit) || 0, isAmountHidden)}
                </span>
              </div>
            )}
          </div>

          <CardFooter className="pt-3">
            <Link
              href="/bills"
              className="inline-flex items-center gap-0.5 text-[13px] font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
            >
              View subscription <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </CardFooter>
        </>
      ) : null}
    </Card>
  );
}
