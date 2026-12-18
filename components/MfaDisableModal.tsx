'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/toast';

interface MfaDisableModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function MfaDisableModal({ isOpen, onClose, onSuccess }: MfaDisableModalProps) {
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/v1/auth/mfa/disable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to disable 2FA.');
      }

      toast.add({
        title: '2FA is off',
        description: 'Two-factor authentication has been turned off for your account.',
        type: 'info'
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not disable 2FA.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Turn off two-factor authentication?</DialogTitle>
          <DialogDescription>
            You will only need your password to sign in, which makes your account less secure. Enter your password to confirm.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleDisable} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="mfa-disable-pass" className="text-[13px] text-zinc-700 dark:text-zinc-300">
              Password
            </Label>
            <Input
              id="mfa-disable-pass"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              required
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 p-3 rounded-lg">
              {errorMsg}
            </p>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={isLoading}
            >
              {isLoading ? <Loader2 className="animate-spin" /> : <ShieldAlert />}
              Disable 2FA
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
