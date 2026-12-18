'use client';

import React, { useState, useEffect } from 'react';
import { PageLayout } from '@/components/PageLayout';
import { PageHeader } from '@/components/ui/page-header';
import { useBudget } from '@/lib/context/BudgetContext';
import { EditProfileModal } from '@/components/EditProfileModal';
import { MfaSetupModal } from '@/components/MfaSetupModal';
import { MfaDisableModal } from '@/components/MfaDisableModal';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { useTheme } from '@/components/ThemeProvider';
import { cn, formatNepalCurrency } from '@/lib/utils';
import { formatAppDate } from '@/lib/utils/nepaliDate';
import {
  User,
  Shield,
  Sliders,
  Sun,
  Moon,
  Laptop,
  KeyRound,
  Loader2,
  Check,
  Bell,
  Receipt,
  Repeat,
  PiggyBank,
  Wallet,
  Lock,
  Calendar,
  CheckCircle2,
} from 'lucide-react';

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'preferences', label: 'Preferences', icon: Sliders },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

function ToggleSwitch({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: () => void;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onChange}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30',
        checked ? 'bg-emerald-600' : 'bg-zinc-200 dark:bg-zinc-700'
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out',
          checked ? 'translate-x-4' : 'translate-x-0'
        )}
      />
    </button>
  );
}

export default function SettingsPage() {
  const { user, currency, setCurrency, dateSystem, setDateSystem } = useBudget();
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('profile');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  // 2FA / MFA state
  const [is2faEnabled, setIs2faEnabled] = useState(false);
  const [isChecking2fa, setIsChecking2fa] = useState(true);
  const [isMfaSetupOpen, setIsMfaSetupOpen] = useState(false);
  const [isMfaDisableOpen, setIsMfaDisableOpen] = useState(false);

  // Load 2FA status
  const checkMfaStatus = async () => {
    setIsChecking2fa(true);
    try {
      const res = await fetch('/api/v1/auth/mfa/status');
      const data = await res.json();
      setIs2faEnabled(Boolean(data.enabled));
    } catch (e) {
      console.warn('Could not check MFA status:', e);
    } finally {
      setIsChecking2fa(false);
    }
  };

  useEffect(() => {
    checkMfaStatus();
  }, []);

  const handleCurrencyChange = (val: string) => {
    setCurrency(val);
    toast.add({
      title: 'Currency updated',
      description: `Default currency set to ${val}.`,
      type: 'success',
    });
  };

  const handleDateSystemChange = (val: 'BS' | 'AD') => {
    setDateSystem(val);
    toast.add({
      title: 'Calendar updated',
      description: `Displaying in ${val === 'BS' ? 'Bikram Sambat (Nepali BS)' : 'Gregorian (English AD)'}.`,
      type: 'success',
    });
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  const themeOptions = [
    { value: 'light' as const, label: 'Light', icon: Sun },
    { value: 'dark' as const, label: 'Dark', icon: Moon },
    { value: 'system' as const, label: 'System', icon: Laptop },
  ];

  return (
    <PageLayout className="space-y-6">
      <PageHeader
        title="Settings"
        description="Your profile, preferences, security and notifications"
      />

      {/* Navigation tabs */}
      <div role="tablist" aria-label="Settings sections" className="flex items-center gap-1 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                '-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 rounded-t-md',
                isActive
                  ? 'border-emerald-600 text-zinc-900 dark:border-emerald-500 dark:text-white'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ── Profile ── */}
      {activeTab === 'profile' && (
        <section className="max-w-3xl space-y-4">
          <SectionHeader
            title="Profile"
            description="How you appear in Bachat"
            actions={
              <Button variant="outline" size="sm" onClick={() => setIsProfileModalOpen(true)}>
                Edit profile
              </Button>
            }
          />
          <Card className="gap-0 py-1">
            <div className="flex items-center gap-4 py-4">
              <div className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center overflow-hidden shrink-0">
                {user?.avatar_url ? (
                  <Image
                    src={user.avatar_url}
                    alt="Avatar"
                    width={48}
                    height={48}
                    className="object-cover w-full h-full"
                    unoptimized
                  />
                ) : (
                  <User className="h-6 w-6 text-zinc-400" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-zinc-900 dark:text-white">
                  {user?.full_name || 'Your account'}
                </p>
                <p className="truncate text-[13px] text-zinc-500 dark:text-zinc-400">
                  {user?.email || 'No email added'}
                </p>
              </div>
            </div>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border-t border-zinc-100 dark:border-zinc-800">
              <SettingsRow label="Full name">
                <span className="text-sm text-zinc-700 dark:text-zinc-300">{user?.full_name || 'Not added'}</span>
              </SettingsRow>
              <SettingsRow label="Email">
                <span className="text-sm text-zinc-700 dark:text-zinc-300">{user?.email || 'Not added'}</span>
              </SettingsRow>
              <SettingsRow label="Phone">
                <span className="text-sm text-zinc-700 dark:text-zinc-300">{user?.phone || 'Not added'}</span>
              </SettingsRow>
              <SettingsRow label="Account status">
                <Badge variant="primary">Active</Badge>
              </SettingsRow>
            </div>
          </Card>
        </section>
      )}

      {/* ── Security ── */}
      {activeTab === 'security' && (
        <section className="max-w-3xl space-y-6">
          <div className="space-y-4">
            <SectionHeader title="Security" description="Protect your account when you sign in" />
            <Card className="gap-0 py-1">
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                <SettingsRow
                  label={
                    <span className="inline-flex items-center gap-2">
                      Two-factor authentication
                      {isChecking2fa ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-400" aria-label="Checking status" />
                      ) : is2faEnabled ? (
                        <Badge variant="primary">On</Badge>
                      ) : (
                        <Badge variant="secondary">Off</Badge>
                      )}
                    </span>
                  }
                  description="Ask for a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, Authy) each time you sign in."
                >
                  {is2faEnabled ? (
                    <span className="inline-flex items-center gap-1.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden /> Enabled
                    </span>
                  ) : (
                    <Button size="sm" onClick={() => setIsMfaSetupOpen(true)}>
                      <KeyRound /> Set up 2FA
                    </Button>
                  )}
                </SettingsRow>
                <SettingsRow
                  label="Encrypted credentials"
                  description="Bank and wallet credentials and tokens are encrypted at rest."
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-label="On" />
                </SettingsRow>
                <SettingsRow
                  label="Hide amounts"
                  description="Use privacy mode to mask balances when someone can see your screen."
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-label="Available" />
                </SettingsRow>
              </div>
            </Card>
          </div>

          {is2faEnabled && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Turn off two-factor authentication</p>
                  <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                    You will only need your password to sign in. This makes your account easier to break into.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsMfaDisableOpen(true)}
                  className="shrink-0 border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
                >
                  <Lock /> Disable 2FA
                </Button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ── Preferences ── */}
      {activeTab === 'preferences' && (
        <section className="max-w-3xl space-y-4">
          <SectionHeader title="Preferences" description="Appearance, calendar and currency" />
          <Card className="gap-0 py-1">
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              <SettingsRow label="Theme" description="Light, dark, or follow your device">
                <div role="radiogroup" aria-label="Theme" className="inline-flex items-center rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800/80">
                  {themeOptions.map((opt) => {
                    const Icon = opt.icon;
                    const isActive = theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={isActive}
                        onClick={() => setTheme(opt.value)}
                        className={cn(
                          'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40',
                          isActive
                            ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                            : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </SettingsRow>

              <SettingsRow label="Calendar" description="Show dates in Bikram Sambat (BS) or Gregorian (AD)">
                <Select
                  value={dateSystem || 'BS'}
                  onValueChange={(val) => val && handleDateSystemChange(val as 'BS' | 'AD')}
                >
                  <SelectTrigger className="w-full sm:w-64" aria-label="Calendar">
                    <SelectValue placeholder="Select calendar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BS">BS – Bikram Sambat (नेपाली पात्रो)</SelectItem>
                    <SelectItem value="AD">AD – Gregorian (English calendar)</SelectItem>
                  </SelectContent>
                </Select>
              </SettingsRow>

              <SettingsRow label="Currency" description="Used for balances and amounts">
                <Select value={currency || 'NPR'} onValueChange={(val) => val && handleCurrencyChange(val)}>
                  <SelectTrigger className="w-full sm:w-64" aria-label="Currency">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NPR">NPR – Nepalese rupee (Rs.)</SelectItem>
                    <SelectItem value="USD">USD – US dollar ($)</SelectItem>
                    <SelectItem value="EUR">EUR – Euro (€)</SelectItem>
                    <SelectItem value="INR">INR – Indian rupee (₹)</SelectItem>
                  </SelectContent>
                </Select>
              </SettingsRow>

              <SettingsRow label="Preview" description="How dates and amounts will look">
                <div className="text-sm text-right tabular-nums">
                  <span className="text-zinc-700 dark:text-zinc-300">{formatAppDate(todayStr, dateSystem)}</span>
                  <span className="mx-2 text-zinc-300 dark:text-zinc-600">·</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {currency === 'NPR' || !currency
                      ? formatNepalCurrency(12500)
                      : `${currency} ${formatNepalCurrency(12500, false)}`}
                  </span>
                </div>
              </SettingsRow>
            </div>
          </Card>
        </section>
      )}

      {/* ── Notifications ── */}
      {activeTab === 'notifications' && (
        <section className="max-w-3xl space-y-4">
          <SectionHeader
            title="Notifications"
            description="Choose which alerts and reminders you get"
          />
          <Card className="gap-0 py-1">
            <NotificationPreferencesTable />
          </Card>
        </section>
      )}

      {/* Profile Edit Modal */}
      <EditProfileModal isOpen={isProfileModalOpen} onClose={() => setIsProfileModalOpen(false)} />

      {/* MFA Modals */}
      <MfaSetupModal
        isOpen={isMfaSetupOpen}
        onClose={() => setIsMfaSetupOpen(false)}
        onSuccess={() => {
          setIs2faEnabled(true);
        }}
      />
      <MfaDisableModal
        isOpen={isMfaDisableOpen}
        onClose={() => setIsMfaDisableOpen(false)}
        onSuccess={() => {
          setIs2faEnabled(false);
        }}
      />
    </PageLayout>
  );
}

function NotificationPreferencesTable() {
  const [preferences, setPreferences] = useState<Record<string, { inApp: boolean; push: boolean }>>({});
  const [isLoading, setIsLoading] = useState(true);

  const CATEGORIES = [
    { key: 'bills', label: 'Bill reminders', description: 'Upcoming and overdue bills', icon: Receipt },
    { key: 'recurring', label: 'Recurring payments', description: 'Due dates and rollover approvals', icon: Repeat },
    { key: 'transactions', label: 'Transactions and income', description: 'New imported transactions and income', icon: Wallet },
    { key: 'budgets', label: 'Budget warnings', description: 'When a category nears or passes its limit', icon: PiggyBank },
    { key: 'system', label: 'Account and security', description: 'Sign-ins and other account events', icon: Shield },
  ];

  const fetchPrefs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/v1/notifications/preferences');
      if (res.ok) {
        const data = await res.json();
        setPreferences(data.preferences || {});
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPrefs();
  }, []);

  const handleToggle = async (category: string) => {
    const current = preferences[category] || { inApp: true, push: true };
    const nextState = !current.inApp;
    const updated = {
      ...preferences,
      [category]: { inApp: nextState, push: nextState },
    };
    setPreferences(updated);
    try {
      await fetch('/api/v1/notifications/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences: updated }),
      });
      toast.add({
        title: 'Notifications updated',
        description: `${nextState ? 'Enabled' : 'Disabled'} ${category} notifications.`,
        type: 'success',
      });
    } catch (e: any) {
      toast.add({ title: 'Update failed', description: e.message, type: 'error' });
    }
  };

  if (isLoading) {
    return (
      <div className="divide-y divide-zinc-100 dark:divide-zinc-800" aria-label="Loading preferences">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 py-4 animate-pulse">
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-40 rounded bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-3 w-64 max-w-full rounded bg-zinc-100 dark:bg-zinc-800" />
            </div>
            <div className="h-5 w-9 rounded-full bg-zinc-100 dark:bg-zinc-800" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
      {CATEGORIES.map((cat) => {
        const pref = preferences[cat.key] || { inApp: true, push: true };
        const isEnabled = pref.inApp ?? true;
        return (
          <SettingsRow key={cat.key} label={cat.label} description={cat.description} inline>
            <ToggleSwitch
              checked={isEnabled}
              onChange={() => handleToggle(cat.key)}
              ariaLabel={`Notifications for ${cat.label}`}
            />
          </SettingsRow>
        );
      })}
    </div>
  );
}

/** Settings row: label + description on the left, control on the right. */
function SettingsRow({
  label,
  description,
  children,
  inline = false,
}: {
  label: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  inline?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex justify-between gap-3 py-4',
        inline ? 'flex-row items-center' : 'flex-col sm:flex-row sm:items-center'
      )}
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{label}</div>
        {description && <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">{description}</p>}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  );
}
