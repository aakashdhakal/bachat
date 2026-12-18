'use client';

import React from 'react';
import { Sidebar } from '@/components/Sidebar';
import { Navbar } from '@/components/Navbar';
import { MobileNav } from '@/components/MobileNav';
import { cn } from '@/lib/utils';

interface PageLayoutProps {
  children: React.ReactNode;
  onOpenAddTransaction?: () => void;
  onOpenAddAccount?: () => void;
  className?: string;
}

export function PageLayout({
  children,
  onOpenAddTransaction,
  onOpenAddAccount,
  className,
}: PageLayoutProps) {
  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          onOpenAddTransaction={onOpenAddTransaction}
          onOpenAddAccount={onOpenAddAccount}
        />

        <main
          className={cn(
            'flex w-full flex-1 flex-col space-y-6 px-4 pt-6 pb-28 sm:px-6 md:pb-12 lg:px-8 lg:pt-8',
            className,
          )}>
          {children}
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
