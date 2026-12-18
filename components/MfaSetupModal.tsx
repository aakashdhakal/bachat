'use client';

import React, { useState, useEffect } from 'react';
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
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  InputOTPSeparator,
  REGEXP_ONLY_DIGITS
} from '@/components/ui/input-otp';
import { Label } from '@/components/ui/label';
import { ShieldCheck, Copy, Check, Loader2, KeyRound, Smartphone } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import Image from 'next/image';

interface MfaSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function MfaSetupModal({ isOpen, onClose, onSuccess }: MfaSetupModalProps) {
  const [step, setStep] = useState<'loading' | 'qr' | 'verifying'>('loading');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [secret, setSecret] = useState('');
  const [token, setToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setStep('loading');
      setQrCodeUrl('');
      setSecret('');
      setToken('');
      setCopied(false);
      setIsLoading(false);
      setErrorMsg('');
      return;
    }

    const initSetup = async () => {
      setIsLoading(true);
      setErrorMsg('');
      try {
        const res = await fetch('/api/v1/auth/mfa/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to initialize MFA setup.');
        }

        setQrCodeUrl(data.qrCodeDataUrl);
        setSecret(data.secret);
        setStep('qr');
      } catch (err: any) {
        setErrorMsg(err.message || 'Could not load MFA QR code.');
        toast.add({
          title: 'Setup Error',
          description: err.message || 'Failed to generate 2FA key.',
          type: 'error'
        });
      } finally {
        setIsLoading(false);
      }
    };

    initSetup();
  }, [isOpen]);

  const handleCopySecret = () => {
    if (!secret) return;
    navigator.clipboard.writeText(secret);
    setCopied(true);
    toast.add({
      title: 'Secret Copied',
      description: 'Manual 2FA setup key copied to clipboard.',
      type: 'info'
    });
    setTimeout(() => setCopied(false), 2500);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || token.trim().length < 6) {
      setErrorMsg('Please enter the full 6-digit code.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/v1/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.trim() })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Verification failed.');
      }

      toast.add({
        title: '2FA is on',
        description: 'You will be asked for a code each time you sign in.',
        type: 'success'
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid verification code.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Set up two-factor authentication</DialogTitle>
          <DialogDescription>
            Scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Authy), then enter the 6-digit code it shows.
          </DialogDescription>
        </DialogHeader>

        {isLoading && step === 'loading' ? (
          <div className="flex flex-col items-center justify-center py-10 space-y-3">
            <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
            <p className="text-sm text-zinc-500 dark:text-zinc-400">Creating your 2FA key…</p>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4 py-2">
            {/* QR Code Container */}
            <div className="flex flex-col items-center justify-center">
              {qrCodeUrl ? (
                <div className="relative w-48 h-48 bg-white p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 flex items-center justify-center">
                  <Image
                    src={qrCodeUrl}
                    alt="2FA QR Code"
                    width={180}
                    height={180}
                    className="w-full h-full object-contain rounded-lg"
                    unoptimized
                  />
                </div>
              ) : null}

              {/* Manual Secret Key Backup */}
              <div className="mt-4 w-full space-y-1.5 text-center">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Can&apos;t scan? Enter this key in your app instead</p>
                <div className="mx-auto flex max-w-full w-fit items-center justify-center gap-1.5 bg-zinc-100 dark:bg-zinc-800/80 pl-3 pr-1 py-1 rounded-lg">
                  <span className="text-sm font-code tracking-wider text-zinc-900 dark:text-zinc-100 select-all truncate">
                    {secret}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySecret}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:hover:bg-zinc-700 dark:hover:text-white transition-colors"
                    title="Copy key"
                    aria-label="Copy key"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Token Verification Input */}
            <div className="space-y-2 pt-2 flex flex-col items-center">
              <Label htmlFor="mfa-token-input" className="text-[13px] text-zinc-700 dark:text-zinc-300 self-start">
                6-digit code
              </Label>
              <div className="w-full flex justify-center py-1">
                <InputOTP
                  id="mfa-token-input"
                  maxLength={6}
                  pattern={REGEXP_ONLY_DIGITS}
                  value={token}
                  onChange={(val) => setToken(val)}
                  autoFocus
                >
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                  </InputOTPGroup>
                  <InputOTPSeparator />
                  <InputOTPGroup>
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
              </div>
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
                disabled={isLoading || token.trim().length < 6}
              >
                {isLoading ? <Loader2 className="animate-spin" /> : <KeyRound />}
                Turn on 2FA
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
