'use client';

import React, { useState } from 'react';
import { useSession, signIn } from 'next-auth/react';
import { safeSignOut } from '@/lib/auth-client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { LogOut, AlertCircle, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import Image from 'next/image';
import { toast } from '@/components/ui/toast';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'signup';
}

export function AuthModal({ isOpen, onClose, initialMode = 'login' }: AuthModalProps) {
  const { data: session } = useSession();
  const user = session?.user;
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    if (mode === 'login') {
      const res = await signIn('credentials', { email, password, redirect: false });
      if (res?.error) {
        setErrorMsg(res.error);
        toast.add({ title: 'Sign-in failed', description: res.error, type: 'error' });
      } else {
        toast.add({ title: 'Welcome back!', description: 'Signed in successfully.', type: 'success' });
        onClose();
      }
    } else {
      try {
        const regRes = await fetch('/api/v1/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, name: fullName })
        });
        const regData = await regRes.json();
        if (!regRes.ok) throw new Error(regData.error || 'Registration failed');

        await signIn('credentials', { email, password, redirect: false });
        toast.add({ title: 'Account created', description: 'Your Bachat account is ready.', type: 'success' });
        onClose();
      } catch (err: any) {
        setErrorMsg(err.message || 'Sign up failed');
        toast.add({ title: 'Sign-up failed', description: err.message || 'Could not register.', type: 'error' });
      }
    }

    setLoading(false);
  };

  const handleSignOut = async () => {
    toast.add({ title: 'Signed out', description: 'Session ended.', type: 'info' });
    onClose();
    await safeSignOut('/login');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader className="items-center text-center">
          <div className="mb-2 flex justify-center">
            <Image
              src="/logo.svg"
              alt="Bachat"
              width={140}
              height={40}
              className="h-8 w-auto dark:hidden"
              priority
            />
            <Image
              src="/logo-for-dark.svg"
              alt="Bachat"
              width={140}
              height={40}
              className="h-8 w-auto hidden dark:block"
              priority
            />
          </div>
          <DialogTitle>
            {user ? 'Your session' : mode === 'login' ? 'Sign in to Bachat' : 'Create an account'}
          </DialogTitle>
          <DialogDescription>
            {user
              ? 'You are signed in on this device.'
              : 'Your accounts, wallets and budgets in one place.'}
          </DialogDescription>
        </DialogHeader>

        {user ? (
          <div className="space-y-4 py-2">
            <div className="flex items-start justify-between gap-3 rounded-lg bg-zinc-50 p-4 dark:bg-zinc-800/50">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-zinc-900 dark:text-white">{user.name || user.email}</p>
                <p className="truncate text-[13px] text-zinc-500 dark:text-zinc-400">{user.email}</p>
              </div>
              <Badge variant="primary" className="shrink-0 capitalize">
                {(user as any).role || 'User'}
              </Badge>
            </div>

            <Button
              onClick={handleSignOut}
              variant="outline"
              className="w-full text-rose-600 hover:text-rose-700 dark:text-rose-400"
            >
              <LogOut /> Sign out
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            {errorMsg && (
              <Alert variant="destructive" className="rounded-lg">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{errorMsg}</AlertDescription>
              </Alert>
            )}

            {mode === 'signup' && (
              <div className="space-y-1.5">
                <Label htmlFor="full_name" className="text-[13px] text-zinc-700 dark:text-zinc-300">
                  Full name
                </Label>
                <Input
                  id="full_name"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-[13px] text-zinc-700 dark:text-zinc-300">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pass" className="text-[13px] text-zinc-700 dark:text-zinc-300">
                Password
              </Label>
              <Input
                id="pass"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <Button type="submit" disabled={loading} className="w-full mt-2">
              {loading && <Loader2 className="animate-spin" />}
              {loading
                ? mode === 'login' ? 'Signing in…' : 'Creating account…'
                : mode === 'login' ? 'Sign in' : 'Create account'}
            </Button>

            <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">
              {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'signup' : 'login');
                  setErrorMsg('');
                }}
                className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                {mode === 'login' ? 'Create one' : 'Sign in'}
              </button>
            </p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
