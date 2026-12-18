'use client';

import React, { ReactNode } from 'react';
import { Smartphone, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface MobileFrameWrapperProps {
  isMobilePreview: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function MobileFrameWrapper({ isMobilePreview, onClose, children }: MobileFrameWrapperProps) {
  if (!isMobilePreview) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-zinc-950 p-4 md:p-8 flex flex-col items-center justify-center relative overflow-x-hidden">
      {/* Top Banner Control */}
      <div className="mb-4 flex items-center justify-between w-full max-w-sm text-zinc-300">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-zinc-400" />
          <span className="text-sm font-medium">Mobile preview <span className="text-zinc-500">390 × 844</span></span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="text-zinc-300 hover:bg-zinc-800 hover:text-white dark:hover:bg-zinc-800"
        >
          <X /> Exit preview
        </Button>
      </div>

      {/* Simulated Device Frame */}
      <div className="relative w-[390px] h-[820px] bg-background rounded-[48px] border-[12px] border-zinc-800 shadow-lg overflow-hidden flex flex-col">
        {/* Dynamic Island / Notch */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-5 bg-zinc-800 rounded-b-2xl z-50 flex items-center justify-center">
          <div className="w-3 h-3 rounded-full bg-zinc-900 mr-2"></div>
          <div className="w-2 h-2 rounded-full bg-zinc-900"></div>
        </div>

        {/* Status Bar */}
        <div className="h-9 w-full pt-2 px-6 flex items-center justify-between text-xs font-semibold text-foreground z-40 bg-background">
          <span>9:41</span>
          <div className="flex items-center gap-1.5">
            <span>5G</span>
            <div className="w-5 h-2.5 rounded-sm border border-foreground/60 p-0.5 flex items-center">
              <div className="h-full w-full bg-foreground/70 rounded-xs"></div>
            </div>
          </div>
        </div>

        {/* Scrollable Mobile View Content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden relative">
          {children}
        </div>

        {/* iOS Home Bar */}
        <div className="h-5 w-full bg-background flex items-center justify-center z-40 pb-1">
          <div className="w-32 h-1 bg-zinc-400 dark:bg-zinc-600 rounded-full"></div>
        </div>
      </div>
    </div>
  );
}

