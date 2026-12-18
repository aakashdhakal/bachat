'use client';

import React from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';

function ServiceRow({ logo, alt, name, description, href }: {
  logo: string;
  alt: string;
  name: string;
  description: string;
  href: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <Image unoptimized src={logo} alt={alt} width={32} height={32} className="h-8 w-8 shrink-0 object-contain" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-zinc-900 dark:text-white">{name}</p>
          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{description}</p>
        </div>
      </div>
      <Link href={href} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
        Connect
      </Link>
    </div>
  );
}

export function QuickBillsWidget() {
  const { neaSettings, worldlinkSettings, meroShareSettings } = useBudget();

  const isNeaConnected = Boolean(neaSettings && neaSettings.location && neaSettings.sc_no && neaSettings.consumer_id);
  const isWorldlinkConnected = Boolean(worldlinkSettings && worldlinkSettings.username);
  const isMeroShareConnected = Boolean(meroShareSettings?.clientId && meroShareSettings?.username);

  // If all services are connected, return null so live widgets display cleanly
  if (isNeaConnected && isWorldlinkConnected && isMeroShareConnected) {
    return null;
  }

  return (
    <Card className="h-full justify-between">
      <CardHeader>
        <CardTitle>Connect services</CardTitle>
        <CardDescription>Track Nepali bills and your demat portfolio automatically.</CardDescription>
      </CardHeader>

      <CardContent className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {!isNeaConnected && (
          <ServiceRow logo="/logos/nea.png" alt="NEA" name="NEA electricity" description="Due amount and payment history" href="/bills" />
        )}
        {!isWorldlinkConnected && (
          <ServiceRow logo="/logos/worldlink.png" alt="WorldLink" name="WorldLink internet" description="Expiry date and renewals" href="/bills" />
        )}
        {!isMeroShareConnected && (
          <ServiceRow logo="/logos/meroshare.png" alt="MeroShare" name="MeroShare" description="Demat holdings and portfolio value" href="/portfolio" />
        )}
      </CardContent>

      <CardFooter className="justify-end">
        <Link
          href="/bills"
          className="inline-flex items-center gap-0.5 text-[13px] font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
        >
          Manage bills <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </CardFooter>
    </Card>
  );
}
