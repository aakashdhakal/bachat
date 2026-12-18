'use client';

import React from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardFooter } from '@/components/ui/card';
import { maskCurrency } from '@/lib/utils';
import { RefreshCcw, AlertCircle, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';

export function NeaBillWidget() {
  const { neaSettings, neaDataList, loadingNea, neaError, fetchNeaData, isAmountHidden } = useBudget();

  const primaryNea = neaSettings;
  const neaData = neaDataList && neaDataList.length > 0 ? neaDataList[0] : null;

  if (!primaryNea?.location || !primaryNea?.sc_no || !primaryNea?.consumer_id) {
    return null;
  }

  return (
    <Card className="justify-between">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Image unoptimized src="/logos/nea.png" alt="NEA" width={28} height={28} className="h-7 w-7 shrink-0 object-contain" />
          <h3 className="text-[15px] font-semibold text-zinc-900 dark:text-white">NEA electricity</h3>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => fetchNeaData(true)}
          disabled={loadingNea}
          aria-label="Sync NEA bill"
          title="Sync now"
        >
          <RefreshCcw className={loadingNea ? 'animate-spin' : ''} />
        </Button>
      </div>

      {neaError ? (
        <div className="flex w-full items-start gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>{neaError}</p>
        </div>
      ) : loadingNea && !neaData ? (
        <div className="space-y-2">
          <div className="h-3 w-20 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-7 w-32 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
        </div>
      ) : neaData ? (
        <>
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Amount due</p>
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <span className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
                {maskCurrency(neaData.payableAmount, isAmountHidden)}
              </span>
              {neaData.payableAmount <= 0 ? (
                <Badge variant="primary">Paid</Badge>
              ) : (
                <Badge variant="warning">Due</Badge>
              )}
            </div>

            {neaData.payableAmount <= 0 && neaData.history?.length > 0 && (
              <div className="mt-3 flex items-center justify-between text-[13px]">
                <span className="text-zinc-500 dark:text-zinc-400">Last paid {neaData.history[0].billDate}</span>
                <span className="font-medium tabular-nums text-zinc-900 dark:text-white">
                  {maskCurrency(Number(neaData.history[0].paidAmount) || 0, isAmountHidden)}
                </span>
              </div>
            )}
          </div>

          <CardFooter className="pt-3">
            <Link
              href="/bills"
              className="inline-flex items-center gap-0.5 text-[13px] font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
            >
              View bill <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </CardFooter>
        </>
      ) : null}
    </Card>
  );
}
