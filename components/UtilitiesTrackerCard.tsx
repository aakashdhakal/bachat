'use client';

import React from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import { ChevronRight, RefreshCcw } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatAppDate } from '@/lib/utils/nepaliDate';
import { maskCurrency } from '@/lib/utils';

export function UtilitiesTrackerCard() {
  const {
    neaSettings,
    neaDataList,
    loadingNea,
    fetchNeaData,
    worldlinkSettings,
    worldlinkDataList,
    loadingWorldlink,
    fetchWorldlinkData,
    meroShareSettings,
    meroShareData,
    loadingMeroShare,
    fetchMeroShareData,
    isAmountHidden,
    dateSystem
  } = useBudget();

  const primaryNea = neaSettings;
  const isNeaConfigured = Boolean(primaryNea?.location && primaryNea?.sc_no && primaryNea?.consumer_id);
  const primaryWorldlink = worldlinkSettings;
  const isWorldlinkConfigured = Boolean(primaryWorldlink?.username);

  const neaData = neaDataList && neaDataList.length > 0 ? neaDataList[0] : null;
  const worldlinkData = worldlinkDataList && worldlinkDataList.length > 0 ? worldlinkDataList[0] : null;
  const isMeroShareConfigured = Boolean(meroShareSettings?.clientId && meroShareSettings?.username);

  // MeroShare calculations
  const meroShareVal = Number(meroShareData?.totalValueAsOfLastTransactionPrice || 0);
  const meroSharePrevVal = Number(meroShareData?.totalValueAsOfPreviousClosingPrice || 0);
  const meroShareDiff = meroShareVal - meroSharePrevVal;
  const isMeroShareUp = meroShareDiff >= 0;

  // Worldlink calculations
  const isWlExpired = worldlinkData?.subscription && parseInt(worldlinkData.subscription.remaining_days) <= 0;
  const wlDays = worldlinkData?.subscription?.remaining_days ?? '--';
  const latestWlTx = (() => {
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

  const handleRefreshAll = () => {
    if (isNeaConfigured) fetchNeaData(true);
    if (isWorldlinkConfigured) fetchWorldlinkData(true);
    if (isMeroShareConfigured) fetchMeroShareData(true);
  };

  const isAnyLoading = loadingNea || loadingWorldlink || loadingMeroShare;

  const linkClass =
    'inline-flex items-center gap-0.5 text-[13px] font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400';

  const slot = ({
    logo,
    alt,
    name,
    href,
    configured,
    badge,
    loading,
    loadingText,
    setupText,
    primary,
    secondary,
  }: {
    logo: string;
    alt: string;
    name: string;
    href: string;
    configured: boolean;
    badge?: React.ReactNode;
    loading: boolean;
    loadingText: string;
    setupText: string;
    primary?: React.ReactNode;
    secondary?: React.ReactNode;
  }) => (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <Image unoptimized src={logo} alt={alt} width={28} height={28} className="h-7 w-7 shrink-0 object-contain" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Link href={href} className="truncate text-sm font-medium text-zinc-900 hover:underline underline-offset-4 dark:text-white">
              {name}
            </Link>
            {configured && !loading && badge}
          </div>
          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
            {!configured ? setupText : loading ? loadingText : secondary}
          </p>
        </div>
      </div>
      {configured ? (
        loading ? (
          <div className="h-4 w-16 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
        ) : (
          <div className="shrink-0 text-right text-sm font-medium tabular-nums text-zinc-900 dark:text-white">{primary}</div>
        )
      ) : (
        <Link href={href} className={linkClass}>
          Connect <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </div>
  );

  const wlDaysNum = parseInt(wlDays);

  return (
    <Card className="h-full justify-between">
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div className="space-y-1">
          <CardTitle>Utilities</CardTitle>
          <CardDescription>Synced bills and portfolio</CardDescription>
        </div>
        {(isNeaConfigured || isWorldlinkConfigured || isMeroShareConfigured) && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleRefreshAll}
            disabled={isAnyLoading}
            aria-label="Sync all"
            title="Sync all"
          >
            <RefreshCcw className={isAnyLoading ? 'animate-spin' : ''} />
          </Button>
        )}
      </CardHeader>

      <CardContent className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {slot({
          logo: '/logos/nea.png',
          alt: 'NEA',
          name: 'NEA electricity',
          href: '/bills',
          configured: isNeaConfigured,
          loading: Boolean(loadingNea && !neaData),
          loadingText: 'Syncing bill…',
          setupText: 'Due amount and payment history',
          badge: neaData && neaData.payableAmount <= 0
            ? <Badge variant="primary">Paid</Badge>
            : <Badge variant="warning">Due</Badge>,
          primary: maskCurrency(neaData ? neaData.payableAmount : 0, isAmountHidden),
          secondary: neaData?.history?.[0]
            ? `Last paid ${maskCurrency(Number(neaData.history[0].paidAmount) || 0, isAmountHidden)} on ${formatAppDate(neaData.history[0].billDate, dateSystem)}`
            : 'Amount due',
        })}

        {slot({
          logo: '/logos/worldlink.png',
          alt: 'WorldLink',
          name: 'WorldLink internet',
          href: '/bills',
          configured: isWorldlinkConfigured,
          loading: Boolean(loadingWorldlink && !worldlinkData),
          loadingText: 'Syncing subscription…',
          setupText: 'Expiry date and renewals',
          badge: isWlExpired
            ? <Badge variant="destructive">Expired</Badge>
            : wlDaysNum <= 7
              ? <Badge variant="warning">Expires soon</Badge>
              : <Badge variant="primary">Active</Badge>,
          primary: <>{wlDays} <span className="font-normal text-zinc-500 dark:text-zinc-400">days left</span></>,
          secondary: latestWlTx
            ? `Last paid ${maskCurrency(Number(latestWlTx.credit) || 0, isAmountHidden)} on ${formatAppDate(latestWlTx.date, dateSystem)}`
            : 'Subscription',
        })}

        {slot({
          logo: '/logos/meroshare.png',
          alt: 'MeroShare',
          name: 'MeroShare',
          href: '/portfolio',
          configured: isMeroShareConfigured,
          loading: Boolean(loadingMeroShare && !meroShareData),
          loadingText: 'Syncing portfolio…',
          setupText: 'Demat holdings and portfolio value',
          primary: maskCurrency(meroShareVal, isAmountHidden),
          secondary: meroShareData ? (
            <span className={isMeroShareUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
              {isMeroShareUp ? '+' : '−'}{maskCurrency(Math.abs(meroShareDiff), isAmountHidden)} today
            </span>
          ) : 'Portfolio value',
        })}
      </CardContent>

      <CardFooter className="justify-end">
        <Link href="/bills" className={linkClass}>
          Manage bills <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </CardFooter>
    </Card>
  );
}
