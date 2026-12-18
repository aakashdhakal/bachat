'use client';

import React, { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/toast';
import { useBudget } from '@/lib/context/BudgetContext';
import { UploadCloud, CheckCircle2, FileUp, X, Loader2, ArrowRight } from 'lucide-react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';

interface ImportStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Step = 'upload' | 'mapping' | 'review';

export function ImportStatementModal({ isOpen, onClose }: ImportStatementModalProps) {
  const { accounts, categories } = useBudget();
  const [step, setStep] = useState<Step>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [rawData, setRawData] = useState<any[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  
  // Mapping state
  const [dateCol, setDateCol] = useState<string>('');
  const [amountCol, setAmountCol] = useState<string>('');
  const [descCol, setDescCol] = useState<string>('');
  
  // Review state
  const [parsedTransactions, setParsedTransactions] = useState<any[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [defaultCategoryId, setDefaultCategoryId] = useState<string>('');
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = () => {
    setStep('upload');
    setFile(null);
    setRawData([]);
    setHeaders([]);
    setDateCol('');
    setAmountCol('');
    setDescCol('');
    setParsedTransactions([]);
    setSelectedAccountId('');
    setDefaultCategoryId('');
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;
    
    setFile(uploadedFile);
    const ext = uploadedFile.name.split('.').pop()?.toLowerCase();

    if (ext === 'csv') {
      Papa.parse(uploadedFile, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.meta.fields) {
            setHeaders(results.meta.fields);
            autoMapColumns(results.meta.fields);
          }
          setRawData(results.data);
          setStep('mapping');
        },
        error: (err) => toast.add({ title: 'Could not read file', description: err.message, type: 'error' })
      });
    } else if (ext === 'xlsx' || ext === 'xls') {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { raw: false });
        
        if (data.length > 0) {
          const firstRow = data[0] as Record<string, any>;
          const cols = Object.keys(firstRow);
          setHeaders(cols);
          autoMapColumns(cols);
          setRawData(data);
          setStep('mapping');
        }
      };
      reader.readAsBinaryString(uploadedFile);
    } else {
      toast.add({ title: 'Unsupported file', description: 'Please upload a CSV or Excel file.', type: 'error' });
    }
  };

  const autoMapColumns = (cols: string[]) => {
    const lowerCols = cols.map(c => c.toLowerCase());
    
    const dCol = cols[lowerCols.findIndex(c => c.includes('date') || c.includes('time'))];
    const aCol = cols[lowerCols.findIndex(c => c.includes('amount') || c.includes('dr') || c.includes('cr') || c.includes('value'))];
    const desc = cols[lowerCols.findIndex(c => c.includes('desc') || c.includes('narration') || c.includes('remarks') || c.includes('particulars'))];
    
    if (dCol) setDateCol(dCol);
    if (aCol) setAmountCol(aCol);
    if (desc) setDescCol(desc);
  };

  const handleMappingNext = () => {
    if (!dateCol || !amountCol || !descCol) {
      toast.add({ title: 'Choose all three columns', description: 'Pick the date, amount and description columns.', type: 'error' });
      return;
    }

    const txs = rawData.map((row, i) => {
      let rawAmount = row[amountCol] || '0';
      rawAmount = String(rawAmount).replace(/[^\d.-]/g, '');
      const numAmount = parseFloat(rawAmount);
      
      return {
        id: `row-${i}`,
        date: row[dateCol],
        amount: Math.abs(numAmount || 0),
        type: (numAmount < 0) ? 'expense' : 'income',
        title: row[descCol] || 'Unknown Transaction',
        included: true
      };
    }).filter(tx => tx.amount > 0 && tx.date);

    setParsedTransactions(txs);
    setStep('review');
  };

  const handleToggleInclude = (id: string) => {
    setParsedTransactions(prev => prev.map(tx => tx.id === id ? { ...tx, included: !tx.included } : tx));
  };

  const handleSubmit = async () => {
    if (!selectedAccountId || !defaultCategoryId) {
      toast.add({ title: 'Choose an account and category', description: 'Please select a default account and category.', type: 'error' });
      return;
    }

    const txsToImport = parsedTransactions.filter(tx => tx.included).map(tx => ({
      date: new Date(tx.date).toISOString().split('T')[0],
      amount: tx.amount,
      type: tx.type,
      title: String(tx.title).substring(0, 100), // Truncate just in case
      accountId: selectedAccountId,
      categoryId: defaultCategoryId
    }));

    if (txsToImport.length === 0) {
      toast.add({ title: 'Nothing to import', description: 'No valid transactions selected for import.', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/v1/transactions/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactions: txsToImport, accountId: selectedAccountId })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');

      toast.add({ 
        title: 'Import complete', 
        description: `Imported ${data.importedCount} transactions. ${data.duplicateCount} duplicates ignored.`, 
        type: 'success' 
      });
      handleClose();
      window.location.reload();
    } catch (err: any) {
      toast.add({ title: 'Import failed', description: err.message, type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectClass =
    'h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-900 dark:text-zinc-100 outline-none focus-visible:border-emerald-500 focus-visible:ring-3 focus-visible:ring-emerald-500/15';
  const includedCount = parsedTransactions.filter(t => t.included).length;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import statement</DialogTitle>
          <DialogDescription>
            {step === 'upload' && 'Upload a CSV or Excel statement from your bank or wallet.'}
            {step === 'mapping' && 'Step 2 of 3: tell us which columns hold the date, amount and description.'}
            {step === 'review' && 'Step 3 of 3: choose where to import and untick rows you want to skip.'}
          </DialogDescription>
        </DialogHeader>

        {step === 'upload' && (
          <button
            type="button"
            className="w-full rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 px-6 py-10 flex flex-col items-center justify-center text-center transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
            onClick={() => fileInputRef.current?.click()}
          >
            <UploadCloud className="h-6 w-6 text-zinc-400 mb-3" />
            <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Choose a file to upload</span>
            <span className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-1">CSV, XLS or XLSX, up to 10 MB</span>
            <input
              type="file"
              className="hidden"
              ref={fileInputRef}
              accept=".csv, .xls, .xlsx, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              onChange={handleFileUpload}
            />
          </button>
        )}

        {step === 'mapping' && (
          <div className="space-y-5">
            {file && (
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 truncate">
                {file.name} · {rawData.length} rows
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="map-date">Date column</Label>
              <select id="map-date" value={dateCol} onChange={(e) => setDateCol(e.target.value)} className={selectClass}>
                <option value="">Select column</option>
                {headers.map(h => <option key={h} value={h}>{h}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="map-amount">Amount column</Label>
              <select id="map-amount" value={amountCol} onChange={(e) => setAmountCol(e.target.value)} className={selectClass}>
                <option value="">Select column</option>
                {headers.map(h => <option key={h} value={h}>{h}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="map-desc">Description column</Label>
              <select id="map-desc" value={descCol} onChange={(e) => setDescCol(e.target.value)} className={selectClass}>
                <option value="">Select column</option>
                {headers.map(h => <option key={h} value={h}>{h}</option>)}
              </select>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setStep('upload')}>Back</Button>
              <Button onClick={handleMappingNext}>Continue <ArrowRight /></Button>
            </DialogFooter>
          </div>
        )}

        {step === 'review' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="import-account">Import into</Label>
                <select
                  id="import-account"
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className={selectClass}
                >
                  <option value="">Select account</option>
                  {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="import-category">Category for all rows</Label>
                <select
                  id="import-category"
                  value={defaultCategoryId}
                  onChange={(e) => setDefaultCategoryId(e.target.value)}
                  className={selectClass}
                >
                  <option value="">Select category</option>
                  {categories.filter(c => c.type === 'expense').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden max-h-[300px] overflow-y-auto">
              <table className="w-full text-sm text-left">
                <thead className="sticky top-0 z-10 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
                  <tr>
                    <th className="h-10 pl-4 pr-2 w-10 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      <span className="sr-only">Include</span>
                    </th>
                    <th className="h-10 px-3 text-xs font-medium text-zinc-500 dark:text-zinc-400">Date</th>
                    <th className="h-10 px-3 text-xs font-medium text-zinc-500 dark:text-zinc-400">Description</th>
                    <th className="h-10 pl-3 pr-4 text-xs font-medium text-zinc-500 dark:text-zinc-400 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {parsedTransactions.map(tx => (
                    <tr
                      key={tx.id}
                      className={`hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors ${tx.included ? '' : 'opacity-50'}`}
                    >
                      <td className="h-11 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={tx.included}
                          onChange={() => handleToggleInclude(tx.id)}
                          aria-label={`Include ${tx.title}`}
                          className="h-4 w-4 rounded accent-emerald-600"
                        />
                      </td>
                      <td className="px-3 whitespace-nowrap text-zinc-500 dark:text-zinc-400 truncate max-w-[110px]">{tx.date}</td>
                      <td className="px-3 truncate max-w-[220px] text-zinc-900 dark:text-zinc-100" title={tx.title}>{tx.title}</td>
                      <td className={`pl-3 pr-4 text-right font-semibold tabular-nums whitespace-nowrap ${tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {tx.type === 'income' ? '+' : '\u2212'}{tx.amount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <DialogFooter>
              <Button variant="ghost" onClick={() => setStep('mapping')} disabled={isSubmitting}>Back</Button>
              <Button onClick={handleSubmit} disabled={isSubmitting || includedCount === 0}>
                {isSubmitting && <Loader2 className="animate-spin" />}
                Import {includedCount} transaction{includedCount === 1 ? '' : 's'}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
