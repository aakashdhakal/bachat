'use client';

import React from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import { RefreshCcw, TrendingUp, TrendingDown, AlertCircle, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { maskCurrency } from '@/lib/utils';

export function MeroShareWidget() {
  const { meroShareAccounts, meroShareSettings, meroShareData, loadingMeroShare, meroShareError, fetchMeroShareData, isAmountHidden } = useBudget();

  if (meroShareAccounts.length === 0 && (!meroShareSettings?.clientId || !meroShareSettings?.username)) {
    return null;
  }

  const isUp = meroShareData && (Number(meroShareData.totalValueAsOfLastTransactionPrice) >= Number(meroShareData.totalValueAsOfPreviousClosingPrice));
  const dayChange = meroShareData
    ? Number(meroShareData.totalValueAsOfLastTransactionPrice) - Number(meroShareData.totalValueAsOfPreviousClosingPrice)
    : 0;

  return (
    <Card className="justify-between">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Image unoptimized src="/logos/meroshare.png" alt="" width={20} height={20} className="object-cover h-5 w-5 rounded-full" />
          <h3 className="text-[15px] font-semibold text-zinc-900 dark:text-white">MeroShare portfolio</h3>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => fetchMeroShareData(true)}
          disabled={loadingMeroShare}
          aria-label="Refresh portfolio"
        >
          <RefreshCcw className={loadingMeroShare ? 'animate-spin' : ''} />
        </Button>
      </div>

      {meroShareError ? (
        <div className="flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden />
          <p>{meroShareError}</p>
        </div>
      ) : loadingMeroShare && !meroShareData ? (
        <div className="space-y-2">
          <div className="h-3 w-20 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
          <div className="h-8 w-40 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
        </div>
      ) : meroShareData ? (
        <div className="flex flex-col gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Total value</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-white">
              {maskCurrency(Number(meroShareData.totalValueAsOfLastTransactionPrice || 0), isAmountHidden)}
            </p>
            <p
              className={`mt-1 inline-flex items-center gap-1 text-[13px] font-medium tabular-nums ${
                isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {isUp ? <TrendingUp className="h-3.5 w-3.5" aria-hidden /> : <TrendingDown className="h-3.5 w-3.5" aria-hidden />}
              {isUp ? '+' : '−'}
              {maskCurrency(Math.abs(dayChange), isAmountHidden)}
              <span className="font-normal text-zinc-500 dark:text-zinc-400">today</span>
            </p>
          </div>

          <Link
            href="/portfolio"
            className="flex items-center justify-between border-t border-zinc-100 pt-3 text-sm font-medium text-emerald-700 hover:underline underline-offset-4 dark:border-zinc-800 dark:text-emerald-400"
          >
            View portfolio
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      ) : null}
    </Card>
  );
}
