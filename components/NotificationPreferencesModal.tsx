'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/toast';
import {
  Bell,
  Smartphone,
  Sliders,
  Receipt,
  Repeat,
  Wallet,
  PiggyBank,
  ShieldAlert,
  Loader2,
  Check,
} from 'lucide-react';

interface NotificationPreferencesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface CategoryConfig {
  key: string;
  label: string;
  description: string;
  icon: any;
}

const CATEGORIES: CategoryConfig[] = [
  {
    key: 'bills',
    label: 'Bill payments',
    description: 'Upcoming and overdue utility and service bill reminders.',
    icon: Receipt,
  },
  {
    key: 'recurring',
    label: 'Recurring payments',
    description: 'Rollover due dates and confirmation prompts for recurring items.',
    icon: Repeat,
  },
  {
    key: 'transactions',
    label: 'Transactions and income',
    description: 'Imported expense alerts and new incoming income deposits.',
    icon: Wallet,
  },
  {
    key: 'budgets',
    label: 'Budget limits',
    description: 'Alerts when approaching or exceeding category budget thresholds.',
    icon: PiggyBank,
  },
  {
    key: 'system',
    label: 'Account and security',
    description: 'Security notifications, sync alerts, and important updates.',
    icon: ShieldAlert,
  },
];

export function NotificationPreferencesModal({
  open,
  onOpenChange,
}: NotificationPreferencesModalProps) {
  const [preferences, setPreferences] = useState<Record<string, { inApp: boolean; push: boolean }>>(
    {}
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const fetchPreferences = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/v1/notifications/preferences');
      if (res.ok) {
        const data = await res.json();
        setPreferences(data.preferences || {});
      }
    } catch (err) {
      console.error('Failed to load preferences:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchPreferences();
    }
  }, [open]);

  const handleToggle = (category: string, channel: 'inApp' | 'push') => {
    setPreferences((prev) => {
      const current = prev[category] || { inApp: true, push: true };
      return {
        ...prev,
        [category]: {
          ...current,
          [channel]: !current[channel],
        },
      };
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/v1/notifications/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences }),
      });

      if (!res.ok) throw new Error('Failed to save preferences');

      toast.add({
        title: 'Preferences saved',
        description: 'Your notification channels have been updated.',
        type: 'success',
      });
      onOpenChange(false);
    } catch (err: any) {
      toast.add({
        title: 'Save failed',
        description: err.message,
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Notification preferences</DialogTitle>
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
            Choose which alerts you get in the app and as push notifications.
          </p>
        </DialogHeader>

        {isLoading ? (
          <div className="py-2 space-y-3" aria-label="Loading preferences">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-4 animate-pulse">
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 w-32 rounded bg-zinc-100 dark:bg-zinc-800" />
                  <div className="h-3 w-48 rounded bg-zinc-100 dark:bg-zinc-800" />
                </div>
                <div className="h-4 w-20 rounded bg-zinc-100 dark:bg-zinc-800" />
              </div>
            ))}
          </div>
        ) : (
          <div className="py-1">
            {/* Column headers */}
            <div className="flex items-center justify-between pb-2 text-xs font-medium text-zinc-500 dark:text-zinc-400 border-b border-zinc-100 dark:border-zinc-800">
              <span>Alert</span>
              <div className="flex items-center">
                <span className="w-14 text-center">In-app</span>
                <span className="w-14 text-center">Push</span>
              </div>
            </div>

            {/* Category rows */}
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {CATEGORIES.map((cat) => {
                const pref = preferences[cat.key] || { inApp: true, push: true };

                return (
                  <div key={cat.key} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {cat.label}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {cat.description}
                      </p>
                    </div>

                    <div className="flex items-center shrink-0">
                      <span className="w-14 flex justify-center">
                        <input
                          type="checkbox"
                          checked={pref.inApp}
                          onChange={() => handleToggle(cat.key, 'inApp')}
                          className="h-4 w-4 rounded border-zinc-300 accent-emerald-600 cursor-pointer"
                          aria-label={`In-app alerts for ${cat.label}`}
                        />
                      </span>
                      <span className="w-14 flex justify-center">
                        <input
                          type="checkbox"
                          checked={pref.push}
                          onChange={() => handleToggle(cat.key, 'push')}
                          className="h-4 w-4 rounded border-zinc-300 accent-emerald-600 cursor-pointer"
                          aria-label={`Push alerts for ${cat.label}`}
                        />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isLoading}
          >
            {isSaving && <Loader2 className="animate-spin" />}
            Save preferences
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
