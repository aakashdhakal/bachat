'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  InputOTPSeparator,
  REGEXP_ONLY_DIGITS
} from '@/components/ui/input-otp';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useBudget } from '@/lib/context/BudgetContext';
import { 
  AlertCircle, 
  LogIn, 
  Crown, 
  Loader2, 
  KeyRound, 
  ShieldCheck,
  Eye,
  EyeOff
} from 'lucide-react';
import Image from 'next/image';
import { signIn } from 'next-auth/react';
import { ThemeToggle } from '@/components/ThemeToggle';

interface LoginPageProps {
  initialMode?: 'login' | 'signup';
}

export default function LoginPage({ initialMode = 'login' }: LoginPageProps) {
  const { user } = useBudget();
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [isFirstUser, setIsFirstUser] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  
  // 2FA MFA State
  const [isMfaStep, setIsMfaStep] = useState(false);
  const [totpCode, setTotpCode] = useState('');

  // Check setup status safely
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const res = await fetch('/api/v1/auth/status');
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data.isFirstUser) {
            setIsFirstUser(true);
            setMode('signup');
          }
        }
      } catch (err) {}
    };
    checkStatus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      if (mode === 'login') {
        // Pre-check if email has 2FA enabled before first submit
        if (!isMfaStep && !totpCode) {
          try {
            const checkRes = await fetch('/api/v1/auth/mfa/check-email', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: email.trim() })
            });
            if (checkRes.ok) {
              const checkData = await checkRes.json();
              if (checkData.requires2fa) {
                setIsMfaStep(true);
                setLoading(false);
                return;
              }
            }
          } catch (e) {}
        }

        const res = await signIn('credentials', {
          redirect: false,
          email: email.trim().toLowerCase(),
          password,
          totpCode: totpCode.trim() || undefined,
        });

        if (res?.error) {
          if (res.error.includes('MFA_REQUIRED')) {
            setIsMfaStep(true);
            setErrorMsg('');
          } else {
            setErrorMsg('Invalid email, password, or 2FA code.');
          }
        } else {
          window.location.href = '/';
        }
      } else {
        const res = await fetch('/api/v1/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            email: email.trim().toLowerCase(), 
            password, 
            full_name: fullName.trim() 
          }),
        });
        const result = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(result.error || 'Failed to complete registration.');
        } else {
          const loginRes = await signIn('credentials', {
            redirect: false,
            email: email.trim().toLowerCase(),
            password,
          });
          if (loginRes?.ok || !loginRes?.error) {
            window.location.href = '/';
          } else {
            window.location.href = '/login';
          }
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected authentication error occurred.');
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background font-sans antialiased text-foreground">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600 dark:text-emerald-400" />
          <p className="text-sm font-medium text-muted-foreground">Redirecting to dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-[#f8fafc] dark:bg-zinc-950 text-foreground font-sans antialiased p-6 sm:p-10 lg:p-14 select-none relative overflow-hidden transition-colors">
      
      {/* ── Top Header Logo on the Left Side ── */}
      <header className="w-full flex items-center justify-between z-10">
        <div className="relative flex items-center">
          <Image
            src="/logo.svg"
            alt="Bachat Logo"
            width={180}
            height={48}
            className="h-12 sm:h-14 w-auto dark:hidden"
            priority
          />
          <Image
            src="/logo-for-dark.svg"
            alt="Bachat Logo Dark"
            width={180}
            height={48}
            className="h-12 sm:h-14 w-auto hidden dark:block"
            priority
          />
        </div>

        <ThemeToggle />
      </header>

      {/* ── Centered Form Container ── */}
      <main className="w-full flex-1 flex flex-col justify-center items-center py-10 sm:py-16 z-10">
        <div className="w-full max-w-md space-y-8">
          <div className="space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
              {isFirstUser ? 'System Setup' : 'Start your journey'}
            </span>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-zinc-900 dark:text-white">
              {isMfaStep ? (
                'Check Your Authenticator'
              ) : isFirstUser ? (
                'Create Super Admin'
              ) : (
                'Sign In'
              )}
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium leading-relaxed">
              {isMfaStep ? (
                'Enter the 6-digit  code from your authenticator application.'
              ) : isFirstUser ? (
                'Initialize your primary administrator account to secure Bachat.'
              ) : (
                'Access your accounts, synchronized wallets, and NEPSE portfolio.'
              )}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 pt-2">
            {errorMsg && (
              <Alert variant="destructive" className="py-3 px-3.5 text-xs rounded-xl border-rose-200 dark:border-rose-900">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
              </Alert>
            )}

            {isMfaStep ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-zinc-100/80 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 truncate">
                    2FA Verification for <strong className="font-mono text-zinc-900 dark:text-white">{email}</strong>
                  </p>
                </div>

                <div className="space-y-2 flex flex-col items-center">
                  <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 self-start">
                    6-Digit Authenticator Code
                  </label>
                  <div className="w-full flex justify-center py-2">
                    <InputOTP
                      id="totpCode"
                      maxLength={6}
                      pattern={REGEXP_ONLY_DIGITS}
                      value={totpCode}
                      onChange={(val) => setTotpCode(val)}
                      autoFocus
                    >
                      <InputOTPGroup>
                        <InputOTPSlot index={0} className="h-13 w-12 text-xl" />
                        <InputOTPSlot index={1} className="h-13 w-12 text-xl" />
                        <InputOTPSlot index={2} className="h-13 w-12 text-xl" />
                      </InputOTPGroup>
                      <InputOTPSeparator />
                      <InputOTPGroup>
                        <InputOTPSlot index={3} className="h-13 w-12 text-xl" />
                        <InputOTPSlot index={4} className="h-13 w-12 text-xl" />
                        <InputOTPSlot index={5} className="h-13 w-12 text-xl" />
                      </InputOTPGroup>
                    </InputOTP>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <Input
                      id="full_name"
                      placeholder="Full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      className="h-12 rounded-md bg-white dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus-visible:ring-2 focus-visible:ring-emerald-500/20 focus-visible:border-emerald-500 shadow-2xs"
                    />
                  </div>
                )}

                <div>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="h-12 rounded-md bg-white dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus-visible:ring-2 focus-visible:ring-emerald-500/20 focus-visible:border-emerald-500 shadow-2xs"
                  />
                </div>

                <div className="relative">
                  <Input
                    id="pass"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="h-12 pr-11 rounded-md bg-white dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus-visible:ring-2 focus-visible:ring-emerald-500/20 focus-visible:border-emerald-500 shadow-2xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors p-1"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                  </button>
                </div>
              </div>
            )}

            {/* Primary Action Button */}
            <div className="pt-2">
              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-md text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-xs shadow-emerald-600/20 border border-emerald-500/40 gap-2"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isMfaStep ? (
                  <KeyRound className="h-4 w-4" />
                ) : isFirstUser ? (
                  <Crown className="h-4 w-4" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                {isMfaStep
                  ? 'Verify Code'
                  : isFirstUser
                  ? 'Initialize Super Admin'
                  : 'Sign In'}
              </Button>
            </div>

            {isMfaStep && (
              <button
                type="button"
                onClick={() => {
                  setIsMfaStep(false);
                  setTotpCode('');
                }}
                className="w-full text-center text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors pt-2"
              >
                Back to credentials
              </button>
            )}
          </form>
        </div>
      </main>

      {/* ── Full-Width Bottom Footer at the sides ── */}
      <footer className="w-full flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 pt-6 border-t border-zinc-200/80 dark:border-zinc-800/60 z-10">
        <span>&copy; {new Date().getFullYear()} Bachat. All rights reserved.</span>
        <span>Personal Finance & Nepalese Wealth Management</span>
      </footer>
    </div>
  );
}
