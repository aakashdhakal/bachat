'use client';

import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/toast';
import { useBudget, getBillCategoryId } from '@/lib/context/BudgetContext';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn, maskCurrency } from '@/lib/utils';
import { formatAppDate } from '@/lib/utils/nepaliDate';

interface BillSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  billId: string;
  billType: 'nea' | 'worldlink';
  rawData: any; // API response data containing history/transactions
}

export function BillSyncModal({ isOpen, onClose, billId, billType, rawData }: BillSyncModalProps) {
  const { accounts, categories, addTransaction, transactions, dateSystem, isAmountHidden } = useBudget();
  
  const [parsedTransactions, setParsedTransactions] = useState<any[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && rawData) {
      parseRawData();
    }
  }, [isOpen, rawData]);

  const parseRawData = () => {
    let txs: any[] = [];

    if (billType === 'nea' && rawData.history) {
      // Process only paid NEA bills
      const paidRows = rawData.history.filter((r: any) => r.status === "PAID" && r.paidAmount > 0 && r.paidDate && r.paidDate !== "-");
      
      txs = paidRows.map((row: any, i: number) => {
        let txDate = new Date().toISOString().split('T')[0];
        try {
          const d = new Date(row.paidDate);
          if (!isNaN(d.getTime())) txDate = d.toISOString().split('T')[0];
        } catch (e) {}

        const isDup = transactions.some((tx: any) => {
          if (row.merchantTxnId && row.merchantTxnId !== '-' && tx.merchant_txn_id === row.merchantTxnId) return true;
          return tx.vendor_name === "Nepal Electricity Authority" && Math.abs(tx.amount - row.paidAmount) < 1 && tx.date.substring(0, 7) === txDate.substring(0, 7);
        });

        return {
          id: `nea-${row.merchantTxnId || i}`,
          date: txDate,
          amount: row.paidAmount,
          title: `NEA Bill - ${row.billOf || 'Electricity'}`,
          vendor: 'Nepal Electricity Authority',
          merchantTxnId: row.merchantTxnId !== '-' ? row.merchantTxnId : undefined,
          provider: row.merchant || 'Unknown',
          isDuplicate: isDup,
          included: !isDup
        };
      });
    } else if (billType === 'worldlink' && rawData.transactions) {
      const allTx = [];
      if (rawData.transactions.account_payment) allTx.push(...rawData.transactions.account_payment);
      if (rawData.transactions.online_payment) allTx.push(...rawData.transactions.online_payment);
      
      txs = allTx.map((row: any, i: number) => {
        const amount = Number(row.credit || row.amount || 0);
        
        let txDate = new Date().toISOString().split('T')[0];
        try {
          const d = new Date(row.date || row.transaction_date || row.created_at);
          if (!isNaN(d.getTime())) txDate = d.toISOString().split('T')[0];
        } catch (e) {}

        const txnId = row.invoice_no ? String(row.invoice_no) : (row.transaction_id ? String(row.transaction_id) : undefined);

        const isDup = transactions.some((tx: any) => {
          if (txnId && tx.merchant_txn_id === txnId) return true;
          return tx.vendor_name === "WorldLink Communications" && Math.abs(tx.amount - amount) < 1 && tx.date.substring(0, 7) === txDate.substring(0, 7);
        });

        return {
          id: `wl-${txnId || i}`,
          date: txDate,
          amount: amount,
          title: `WorldLink Bill - ${row.particular || row.description || 'Payment'}`,
          vendor: 'WorldLink Communications',
          merchantTxnId: txnId,
          provider: row.operator || 'WorldLink',
          isDuplicate: isDup,
          included: !isDup
        };
      }).filter(t => t.amount > 0);
    }

    // Sort descending by date
    txs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    setParsedTransactions(txs);
  };

  const handleToggleInclude = (id: string) => {
    setParsedTransactions(prev => prev.map(tx => {
      if (tx.id === id) {
        if (tx.isDuplicate) {
          toast.add({ title: 'Duplicate', description: 'This transaction is already in your ledger.', type: 'error' });
          return tx;
        }
        return { ...tx, included: !tx.included };
      }
      return tx;
    }));
  };

  const selectedAccount = accounts.find(a => a.id === selectedAccountId);
  const totalAmountToSync = parsedTransactions.filter(t => t.included).reduce((sum, t) => sum + t.amount, 0);
  const hasBalanceConflict = selectedAccount && selectedAccount.balance < totalAmountToSync;

  const handleSubmit = async () => {
    if (!selectedAccountId) {
      toast.add({ title: 'Choose an account', description: 'Please select an account to record these payments against.', type: 'error' });
      return;
    }

    const txsToImport = parsedTransactions.filter(tx => tx.included);
    if (txsToImport.length === 0) {
      toast.add({ title: 'Nothing selected', description: 'No transactions selected to sync.', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const catId = getBillCategoryId(categories, billType);

      for (const tx of txsToImport) {
        let note = `Auto-synced ${billType === 'nea' ? 'NEA' : 'WorldLink'} Payment. Platform: ${tx.provider}.`;
        if (tx.merchantTxnId) note += ` Txn ID: ${tx.merchantTxnId}`;
        
        const isConflict = selectedAccount!.balance < tx.amount;
        if (isConflict) {
          note += ` [Needs Attention: Insufficient Balance]`;
        }

        await addTransaction({
          account_id: selectedAccountId,
          category_id: catId,
          type: 'expense',
          amount: tx.amount,
          title: tx.title,
          vendor_name: tx.vendor,
          status: isConflict ? 'pending' : 'paid',
          date: tx.date,
          note: note,
          merchant_txn_id: tx.merchantTxnId
        });
      }

      toast.add({ 
        title: 'Payments imported', 
        description: `Added ${txsToImport.length} payments to your transactions.`, 
        type: 'success' 
      });
      onClose();
    } catch (err: any) {
      toast.add({ title: 'Import failed', description: err.message, type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const includedCount = parsedTransactions.filter(t => t.included).length;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Import {billType === 'nea' ? 'NEA' : 'WorldLink'} payments</DialogTitle>
          <DialogDescription>
            Choose the payments to add to your transactions and the account they were paid from.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label>Paid from</Label>
            <Select value={selectedAccountId} onValueChange={(val) => val && setSelectedAccountId(val)}>
              <SelectTrigger className="w-full md:w-80">
                <SelectValue placeholder="Select account" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map(a => (
                  <SelectItem key={a.id} value={a.id}>
                    <div className="flex items-center justify-between w-full gap-4 pr-4">
                      <span>{a.name}</span>
                      <span className="text-xs tabular-nums text-zinc-500">{maskCurrency(a.balance, isAmountHidden)}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedAccount && (
              <p
                className={cn(
                  'flex items-start gap-1.5 text-[13px]',
                  hasBalanceConflict ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                {hasBalanceConflict ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                )}
                <span>
                  Balance {maskCurrency(selectedAccount.balance, isAmountHidden)}, importing{' '}
                  {maskCurrency(totalAmountToSync, isAmountHidden)}.
                  {hasBalanceConflict && ' Not enough balance, so these will be saved as pending.'}
                </span>
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-zinc-900 dark:text-white">Payments</h4>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">{includedCount} selected</span>
            </div>

            <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
              <div className="max-h-[300px] overflow-y-auto">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                    <tr>
                      <th className="w-10 px-4 py-2.5"><span className="sr-only">Include</span></th>
                      <th className="px-4 py-2.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">Date</th>
                      <th className="px-4 py-2.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">Description</th>
                      <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500 dark:text-zinc-400">Amount</th>
                      <th className="px-4 py-2.5 text-center text-xs font-medium text-zinc-500 dark:text-zinc-400">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {parsedTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-zinc-500 dark:text-zinc-400">No payments found in the bill history.</td>
                      </tr>
                    ) : (
                      parsedTransactions.map((tx) => (
                        <tr
                          key={tx.id}
                          className={cn('transition-colors', tx.isDuplicate ? 'opacity-60' : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/50')}
                        >
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={tx.included}
                              onChange={() => handleToggleInclude(tx.id)}
                              disabled={tx.isDuplicate}
                              aria-label={`Include ${tx.title}`}
                              className="h-4 w-4 cursor-pointer rounded border-zinc-300 accent-emerald-600 disabled:cursor-not-allowed"
                            />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-[13px] text-zinc-500 dark:text-zinc-400">
                            {formatAppDate(tx.date, dateSystem)}
                          </td>
                          <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                            {tx.title}
                          </td>
                          <td className="px-4 py-3 text-right font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                            {maskCurrency(tx.amount, isAmountHidden)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {tx.isDuplicate ? (
                              <Badge variant="secondary">Already added</Badge>
                            ) : tx.included ? (
                              <Badge variant="primary">Will import</Badge>
                            ) : (
                              <Badge variant="secondary">Skipped</Badge>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || includedCount === 0}
          >
            {isSubmitting ? (
              <><Loader2 className="animate-spin" /> Importing…</>
            ) : hasBalanceConflict ? (
              'Import as pending'
            ) : (
              `Import ${includedCount} payment${includedCount === 1 ? '' : 's'}`
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
