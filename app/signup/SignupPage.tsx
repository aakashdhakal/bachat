'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useBudget } from '@/lib/context/BudgetContext';
import { 
  AlertCircle, 
  Crown, 
  Loader2, 
  Eye, 
  EyeOff, 
  Lock,
  ArrowRight
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { toast } from '@/components/ui/toast';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function SignupPage() {
  const { user } = useBudget();
  const [isFirstUser, setIsFirstUser] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');

  // Check setup status
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const res = await fetch('/api/v1/auth/status');
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          setIsFirstUser(!!data.isFirstUser);
        } else {
          setIsFirstUser(false);
        }
      } catch (err) {
        setIsFirstUser(false);
      }
    };
    checkStatus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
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
        toast.add({ 
          title: 'Signup Failed', 
          description: result.error || 'Could not register administrator account.', 
          type: 'error' 
        });
      } else {
        toast.add({ 
          title: 'Super Admin Created', 
          description: 'Signing into Bachat...', 
          type: 'success' 
        });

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
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected error occurred during signup.');
      toast.add({ 
        title: 'Error', 
        description: err.message || 'Registration encountered an error.', 
        type: 'error' 
      });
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

  if (isFirstUser === null) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background font-sans antialiased text-foreground">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600 dark:text-emerald-400" />
          <p className="text-sm font-medium text-muted-foreground">Checking system setup status...</p>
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
          
          {isFirstUser ? (
            /* ── Setup Super Admin Form ── */
            <>
              <div className="space-y-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                  System Setup
                </span>
                <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-zinc-900 dark:text-white">
                  Create Super Admin
                </h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium leading-relaxed">
                  Initialize your primary administrator account to secure and setup Bachat.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5 pt-2">
                {errorMsg && (
                  <Alert variant="destructive" className="py-3 px-3.5 text-xs rounded-xl border-rose-200 dark:border-rose-900">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-4">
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
                      minLength={6}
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

                {/* Primary Action Button */}
                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 rounded-md text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-xs shadow-emerald-600/20 border border-emerald-500/40 gap-2"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Crown className="h-4 w-4" />
                    )}
                    Initialize Super Admin
                  </Button>
                </div>

                <div className="text-center pt-2">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    Already initialized?{' '}
                    <Link href="/login" className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline">
                      Sign In
                    </Link>
                  </span>
                </div>
              </form>
            </>
          ) : (
            /* ── Public Registration Disabled Notice ── */
            <div className="space-y-6 text-center">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 block">
                  Setup Completed
                </span>
                <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-zinc-900 dark:text-white">
                  Registration Closed
                </h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium leading-relaxed">
                  An administrator account has already been created for this Bachat instance. Public registration is restricted.
                </p>
              </div>

              <div className="pt-2">
                <Link href="/login" className="w-full inline-block">
                  <Button
                    type="button"
                    className="w-full h-12 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-xs shadow-emerald-600/20 border border-emerald-500/40 gap-2"
                  >
                    Proceed to Sign In <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </div>
          )}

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
