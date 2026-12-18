'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useBudget } from '@/lib/context/BudgetContext';
import { PageLayout } from '@/components/PageLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn, maskCurrency } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { SectionHeader } from '@/components/ui/section-header';
import { EmptyState } from '@/components/ui/empty-state';
import { formatAppDate, adToBs } from '@/lib/utils/nepaliDate';
import { ArrowLeft, Receipt, RotateCw, Loader2, CheckCircle2 } from 'lucide-react';
import Image from 'next/image';
import { MarkBillPaidModal, MarkBillPaidPrefill } from '@/components/MarkBillPaidModal';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { findBillByIdOrSlug } from '@/lib/utils/bill';
import { BillLogo } from '@/components/BillLogo';
import { findMatchingBillTransaction } from '@/lib/utils/billTransactionMatcher';

/** "Expires in 4 days" / "Expired 2 days ago" from a remaining-days count. */
function formatExpiry(days: number | null): string | null {
  if (days === null || isNaN(days)) return null;
  if (days > 1) return `Expires in ${days} days`;
  if (days === 1) return 'Expires tomorrow';
  if (days === 0) return 'Expires today';
  const ago = Math.abs(days);
  return `Expired ${ago} day${ago === 1 ? '' : 's'} ago`;
}

const thClass = 'py-2.5 px-4 text-xs font-medium text-zinc-500 dark:text-zinc-400';
const tdClass = 'py-3 px-4';

export default function BillDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const { bills, transactions, dateSystem, neaDataList, worldlinkDataList, fetchNeaData, fetchWorldlinkData, loadingNea, loadingWorldlink, accounts, isAmountHidden } = useBudget();

  const rawId = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] : '';
  const bill = findBillByIdOrSlug(bills, rawId);
  const billId = bill?.id || rawId;

  const billTx = transactions.filter(t =>
    t.bill_id === billId ||
    t.title.toLowerCase().includes(bill?.name?.toLowerCase() || '') ||
    (bill?.type === 'nea' && (t.vendor_name === 'NEA' || t.vendor_name === 'Nepal Electricity Authority')) ||
    (bill?.type === 'worldlink' && (t.vendor_name === 'WorldLink' || t.vendor_name === 'WorldLink Communications')) ||
    (bill?.provider && t.vendor_name === bill.provider)
  );

  const [isMarkPaidOpen, setIsMarkPaidOpen] = useState(false);
  const [markPaidPrefill, setMarkPaidPrefill] = useState<MarkBillPaidPrefill | null>(null);

  const handleOpenMarkPaid = (prefill?: MarkBillPaidPrefill) => {
    setMarkPaidPrefill(prefill || null);
    setIsMarkPaidOpen(true);
  };

  // Filters for History
  const [filterYear, setFilterYear] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('All');

  const [historicalDataCache, setHistoricalDataCache] = useState<Record<string, any[]>>({});
  const [loadingYear, setLoadingYear] = useState<string | null>(null);
  const [fetchedCustomerName, setFetchedCustomerName] = useState<string | null>(null);

  useEffect(() => {
    if (!bill) return;
    if (bill.type === 'nea' && (!neaDataList || neaDataList.length === 0)) {
      fetchNeaData();
    }
    if (bill.type === 'worldlink' && (!worldlinkDataList || worldlinkDataList.length === 0)) {
      fetchWorldlinkData();
    }
  }, [bill]);

  const currentYear = useMemo(() => {
    if (dateSystem === 'BS') {
      return adToBs(new Date()).year;
    }
    return new Date().getFullYear();
  }, [dateSystem]);

  const allYears = useMemo(() => {
    if (dateSystem === 'BS') {
      const minBs = 2075;
      const count = Math.max(1, currentYear - minBs + 1);
      return Array.from({ length: count }, (_, i) => String(currentYear - i));
    } else {
      const minAd = 2018;
      const count = Math.max(1, currentYear - minAd + 1);
      return Array.from({ length: count }, (_, i) => String(currentYear - i));
    }
  }, [dateSystem, currentYear]);

  useEffect(() => {
    if (filterYear && !allYears.includes(filterYear)) {
      setFilterYear(allYears[0]);
    }
  }, [allYears, filterYear]);

  const effectiveFilterYear = filterYear && allYears.includes(filterYear) ? filterYear : allYears[0];

  useEffect(() => {
    if (!bill || bill.type !== 'nea') return;
    if (!effectiveFilterYear || historicalDataCache[effectiveFilterYear] || loadingYear === effectiveFilterYear) return;

    const creds = bill.credentials as any;
    if (!creds?.location || !creds?.sc_no || !creds?.consumer_id) return;

    const fetchForYear = async () => {
      setLoadingYear(effectiveFilterYear);
      try {
        let yearAdStart: number;
        let yearAdEnd: number;

        if (dateSystem === 'BS') {
          const bsYear = Number(effectiveFilterYear);
          yearAdStart = bsYear - 57;
          yearAdEnd = bsYear - 56;
        } else {
          const adYear = Number(effectiveFilterYear);
          yearAdStart = adYear;
          yearAdEnd = adYear;
        }

        const res = await fetch('/api/v1/nea-bill/history', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            location: creds.location,
            sc_no: creds.sc_no,
            consumer_id: creds.consumer_id,
            fromDate: `01/01/${yearAdStart}`,
            toDate: `12/31/${yearAdEnd}`
          })
        });

        if (res.ok) {
          const result = await res.json();
          if (result.success && result.history) {
            setHistoricalDataCache(prev => ({ ...prev, [effectiveFilterYear]: result.history }));
          }
          if (result.customerName && result.customerName !== 'Unknown') {
            setFetchedCustomerName(result.customerName);
          }
        }
      } catch (err) {
        console.error('Failed to fetch history for year:', err);
      } finally {
        setLoadingYear(null);
      }
    };

    fetchForYear();
  }, [effectiveFilterYear, bill, historicalDataCache, loadingYear, dateSystem]);

  // Compute pending state & prefill info for header Mark as Paid button
  const billPrefillInfo = useMemo(() => {
    if (!bill) return null;
    if (bill.type === 'nea') {
      const creds = bill.credentials as any;
      const data = neaDataList?.find((d: any) => d.sc_no === creds?.sc_no && d.consumer_id === creds?.consumer_id);
      const payableAmount = data?.payableAmount || 0;
      const latestRecord = data?.history?.[0] || (data?.lastPaidAmount ? { paidAmount: data.lastPaidAmount, billOf: 'Recent' } : null);
      const txnId = latestRecord?.merchantTxnId && latestRecord.merchantTxnId !== '-' ? latestRecord.merchantTxnId : undefined;

      const dbTx = findMatchingBillTransaction(transactions, bill, {
        merchantTxnId: txnId,
        amount: latestRecord?.paidAmount || latestRecord?.payableAmount || payableAmount,
        paidDate: latestRecord?.paidDate,
        billDate: latestRecord?.billDate,
        periodOrMonth: latestRecord?.billOf,
        consumerId: creds?.consumer_id,
        scNo: creds?.sc_no,
        provider: 'NEA'
      });

      const isLatestRecordedPaid = Boolean(dbTx && dbTx.status === 'paid');

      // If payable amount > 0, or not found in recorded transactions, or status pending -> hasDue
      const hasDue = payableAmount > 0 || !isLatestRecordedPaid || (dbTx ? dbTx.status === 'pending' : false);
      const amountToPay = payableAmount > 0 ? payableAmount : (dbTx ? dbTx.amount : (latestRecord?.paidAmount || latestRecord?.payableAmount || latestRecord?.billAmt || bill.amount || 0));

      const neaDateRaw = latestRecord?.paymentDate || latestRecord?.billDate || data?.lastPaidDate;
      let neaDateIso: string | undefined;
      if (neaDateRaw) {
        try {
          const parsed = new Date(neaDateRaw);
          if (!isNaN(parsed.getTime())) {
            neaDateIso = parsed.toISOString().split('T')[0];
          }
        } catch (e) { }
      }

      return {
        amount: amountToPay,
        date: neaDateIso,
        title: `NEA Bill - ${latestRecord?.billOf || 'Due Amount'}`,
        platform: 'NEA',
        merchant: latestRecord?.merchant,
        monthYear: latestRecord?.billOf,
        merchantTxnId: txnId,
        hasDue
      };
    } else if (bill.type === 'worldlink') {
      const creds = bill.credentials as any;
      const data = worldlinkDataList?.find((d: any) => d.username === creds?.username);
      const allTx = [
        ...(data?.transactions?.account_payment || []),
        ...(data?.transactions?.online_payment || []),
        ...(Array.isArray(data?.transactions) ? data.transactions : [])
      ].sort((a: any, b: any) => new Date(b.date || b.transaction_date).getTime() - new Date(a.date || a.transaction_date).getTime());
      const latestTx = allTx[0];
      const txnId = latestTx?.bill_number ? String(latestTx.bill_number) : (latestTx?.invoice_no ? String(latestTx.invoice_no) : (latestTx?.transaction_id ? String(latestTx.transaction_id) : undefined));

      const dbTx = findMatchingBillTransaction(transactions, bill, {
        merchantTxnId: txnId,
        billNumber: latestTx?.bill_number ? String(latestTx.bill_number) : undefined,
        invoiceNo: latestTx?.invoice_no ? String(latestTx.invoice_no) : undefined,
        amount: Number(latestTx?.credit || latestTx?.amount || bill.amount || 0),
        paidDate: latestTx?.date ? latestTx.date.split('T')[0] : undefined,
        periodOrMonth: latestTx?.particular,
        username: creds?.username,
        provider: 'WorldLink'
      });

      const isLatestRecordedPaid = Boolean(dbTx && dbTx.status === 'paid');

      const subscription = data?.subscription;
      const remainingDays = subscription?.remaining_days !== undefined && subscription?.remaining_days !== null ? Number(subscription.remaining_days) : null;
      const hasDue = !isLatestRecordedPaid || (dbTx ? dbTx.status === 'pending' : false) || (remainingDays !== null ? remainingDays <= 10 : false);
      const amountToPay = dbTx ? dbTx.amount : Number(latestTx?.credit || latestTx?.amount || bill.amount || 0);

      const wlDateRaw = latestTx?.date || latestTx?.transaction_date || subscription?.last_online_payment_date;
      let wlDateIso: string | undefined;
      if (wlDateRaw) {
        try {
          const parsed = new Date(wlDateRaw);
          if (!isNaN(parsed.getTime())) {
            wlDateIso = parsed.toISOString().split('T')[0];
          }
        } catch (e) { }
      }

      return {
        amount: amountToPay,
        date: wlDateIso,
        title: `WorldLink - ${latestTx?.particular || 'Internet'}`,
        platform: 'WorldLink',
        merchant: latestTx?.operator,
        merchantTxnId: txnId,
        monthYear: latestTx?.particular,
        hasDue
      };
    } else {
      const matchedTx = findMatchingBillTransaction(transactions, bill, {
        amount: bill.amount,
        billName: bill.name,
        provider: bill.provider
      });

      const isRecordedPaid = Boolean(matchedTx && matchedTx.status === 'paid');
      const hasDue = !isRecordedPaid || (matchedTx ? matchedTx.status === 'pending' : false);
      const amountToPay = matchedTx?.status === 'pending' ? matchedTx.amount : (bill.amount || 0);

      return {
        amount: amountToPay,
        title: `Payment for ${bill.name}`,
        platform: bill.provider || bill.name,
        hasDue
      };
    }
  }, [bill, neaDataList, worldlinkDataList, transactions]);

  if (!bill) {
    return (
      <PageLayout>
        <EmptyState
          icon={Receipt}
          title="Bill not found"
          description="It may have been deleted."
          className="min-h-[50vh]"
          action={
            <Button variant="outline" onClick={() => router.push('/bills')}>
              <ArrowLeft /> Back to bills
            </Button>
          }
        />
      </PageLayout>
    );
  }

  const hasDue = Boolean(billPrefillInfo?.hasDue);

  const summaryCard = ({
    loading,
    amountLabel,
    status,
    note,
    facts,
    footer,
  }: {
    loading?: boolean;
    amountLabel: string;
    status: React.ReactNode;
    note?: React.ReactNode;
    facts: [string, React.ReactNode][];
    footer?: React.ReactNode;
  }) => (
    <Card className="gap-6 md:flex-row md:items-start md:justify-between">
      <div className="space-y-1">
        <p className="text-[13px] text-zinc-500 dark:text-zinc-400">{amountLabel}</p>
        {loading ? (
          <div className="h-9 w-40 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
        ) : (
          <p className="text-3xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
            {maskCurrency(billPrefillInfo?.amount || 0, isAmountHidden)}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {!loading && status}
          {note}
        </div>
      </div>
      <div className="md:w-[360px]">
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-4 w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
            ))}
          </div>
        ) : (
          <dl className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {facts.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-6 py-2 first:pt-0 last:pb-0">
                <dt className="shrink-0 text-zinc-500 dark:text-zinc-400">{label}</dt>
                <dd className="min-w-0 truncate text-right font-medium text-zinc-900 dark:text-zinc-100">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {footer}
      </div>
    </Card>
  );

  const dueBadge = hasDue ? <Badge variant="warning">Due</Badge> : <Badge variant="primary">Paid</Badge>;

  const renderNeaDetails = () => {
    const creds = bill.credentials as any;
    const data = neaDataList?.find((d: any) => d.sc_no === creds?.sc_no && d.consumer_id === creds?.consumer_id) || neaDataList?.[0];

    const activeHistoryData = historicalDataCache[effectiveFilterYear] || data?.history || [];
    const displayName = (data?.customerName && data.customerName !== 'Unknown')
      ? data.customerName
      : (fetchedCustomerName && fetchedCustomerName !== 'Unknown')
        ? fetchedCustomerName
        : (creds?.customerName && creds.customerName !== 'Unknown')
          ? creds.customerName
          : (bill.name || 'Unknown');

    return (
      <div className="space-y-6">
        {summaryCard({
          loading: loadingNea && !data,
          amountLabel: hasDue ? 'Amount due' : 'Last payment',
          status: dueBadge,
          facts: [
            ['Customer', displayName],
            ['SC number', <span key="sc" className="font-code">{creds.sc_no}</span>],
            ['Consumer ID', <span key="cid" className="font-code">{creds.consumer_id}</span>],
          ],
        })}

        {/* History Section */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <SectionHeader title="Bills and payments" description="Statements from Nepal Electricity Authority" />
            <div className="flex items-center gap-2">
              <Select value={effectiveFilterYear} onValueChange={(val: any) => setFilterYear(val || allYears[0])}>
                <SelectTrigger className="w-[130px] h-9">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent className="max-h-[240px]">
                  {allYears.map(year => (
                    <SelectItem key={year} value={year}>{year}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterStatus} onValueChange={(val: any) => setFilterStatus(val || 'All')}>
                <SelectTrigger className="w-[130px] h-9">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All statuses</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="unpaid">Unpaid</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Card className="relative min-h-[160px] gap-0 overflow-hidden p-0">
            {loadingYear === effectiveFilterYear && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 dark:bg-zinc-900/70">
                <Loader2 className="w-5 h-5 animate-spin text-zinc-500" />
              </div>
            )}

            {activeHistoryData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800">
                      <th className={thClass}>Month</th>
                      <th className={thClass}>Bill date</th>
                      <th className={cn(thClass, 'text-right')}>Bill amount</th>
                      <th className={cn(thClass, 'text-right')}>Fine / rebate</th>
                      <th className={cn(thClass, 'text-right')}>Paid</th>
                      <th className={cn(thClass, 'text-right')}>Paid on</th>
                      <th className={cn(thClass, 'text-right')}>Platform</th>
                      <th className={cn(thClass, 'text-center')}>Status</th>
                      <th className={cn(thClass, 'text-center')}><span className="sr-only">Action</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {(() => {
                      const firstRecordedIdx = activeHistoryData.findIndex((tx: any) => {
                        const txnId = tx.merchantTxnId && tx.merchantTxnId !== '-' ? tx.merchantTxnId : undefined;
                        const dbTx = findMatchingBillTransaction(transactions, bill, {
                          merchantTxnId: txnId,
                          amount: tx.paidAmount || tx.payableAmount || tx.billAmt,
                          paidDate: tx.paidDate,
                          billDate: tx.billDate,
                          periodOrMonth: tx.billOf,
                          consumerId: (bill.credentials as any)?.consumer_id,
                          scNo: (bill.credentials as any)?.sc_no,
                          provider: 'NEA'
                        });
                        return Boolean(dbTx && dbTx.status === 'paid');
                      });

                      const isPendingStack = (rawIdx: number) => {
                        if (firstRecordedIdx === -1) {
                          return rawIdx === 0;
                        }
                        return rawIdx < firstRecordedIdx;
                      };

                      const filteredData = activeHistoryData.filter((tx: any) => {
                        const txnId = tx.merchantTxnId && tx.merchantTxnId !== '-' ? tx.merchantTxnId : undefined;
                        const dbTx = findMatchingBillTransaction(transactions, bill, {
                          merchantTxnId: txnId,
                          amount: tx.paidAmount || tx.payableAmount || tx.billAmt,
                          paidDate: tx.paidDate,
                          billDate: tx.billDate,
                          periodOrMonth: tx.billOf,
                          consumerId: (bill.credentials as any)?.consumer_id,
                          scNo: (bill.credentials as any)?.sc_no,
                          provider: 'NEA'
                        });
                        const isRecorded = Boolean(dbTx && dbTx.status === 'paid');
                        const isApiPaid = tx.status === 'PAID' || Boolean(tx.paidDate && tx.paidDate !== '-');
                        const rawIdx = activeHistoryData.indexOf(tx);
                        const isPending = !isRecorded && (isPendingStack(rawIdx >= 0 ? rawIdx : 0) || !isApiPaid);
                        const finalStatus = isPending ? 'pending' : 'paid';
                        const statusLower = finalStatus;

                        let year = null;
                        if (dateSystem === 'BS') {
                          const matchOf = (tx.billOf || '').match(/\d{4}/);
                          if (matchOf) {
                            year = matchOf[0];
                          } else if (tx.billDate) {
                            const d = new Date(tx.billDate);
                            if (!isNaN(d.getTime())) year = String(adToBs(d).year);
                          }
                        } else {
                          if (tx.billDate) {
                            const d = new Date(tx.billDate);
                            if (!isNaN(d.getTime())) year = String(d.getFullYear());
                          } else if (tx.paidDate) {
                            const d = new Date(tx.paidDate);
                            if (!isNaN(d.getTime())) year = String(d.getFullYear());
                          } else {
                            const matchOf = (tx.billOf || '').match(/\d{4}/);
                            if (matchOf) {
                              year = String(Number(matchOf[0]) - 57);
                            }
                          }
                        }

                        const yearMatch = year === effectiveFilterYear;
                        const statusMatch = filterStatus === 'All' || statusLower === filterStatus.toLowerCase();
                        return yearMatch && statusMatch;
                      });

                      const totalBill = filteredData.reduce((sum: number, tx: any) => sum + (tx.billAmt || 0), 0);
                      const netFineRebate = filteredData.reduce((sum: number, tx: any) => sum + ((tx.payableAmount || 0) - (tx.billAmt || 0)), 0);
                      const totalPaid = filteredData.reduce((sum: number, tx: any) => {
                        return sum + (tx.paidAmount || tx.payableAmount || 0);
                      }, 0);

                      const formatPreferredDate = (dateStr: string) => {
                        if (!dateStr || dateStr === '-') return '-';
                        const d = new Date(dateStr);
                        if (isNaN(d.getTime())) return dateStr;
                        if (dateSystem === 'BS') {
                          return adToBs(d).bsDateString;
                        }
                        const y = d.getFullYear();
                        const m = String(d.getMonth() + 1).padStart(2, '0');
                        const day = String(d.getDate()).padStart(2, '0');
                        return `${y}-${m}-${day}`;
                      };

                      return (
                        <>
                          {filteredData.map((tx: any, idx: number) => {
                            const diff = (tx.payableAmount || 0) - (tx.billAmt || 0);
                            const isFine = diff > 0;
                            const absDiff = Math.abs(diff);
                            const txnId = tx.merchantTxnId && tx.merchantTxnId !== '-' ? tx.merchantTxnId : undefined;
                            const dbTx = findMatchingBillTransaction(transactions, bill, {
                              merchantTxnId: txnId,
                              amount: tx.paidAmount || tx.payableAmount || tx.billAmt,
                              paidDate: tx.paidDate,
                              billDate: tx.billDate,
                              periodOrMonth: tx.billOf,
                              consumerId: (bill.credentials as any)?.consumer_id,
                              scNo: (bill.credentials as any)?.sc_no,
                              provider: 'NEA'
                            });
                            const isRecordedInTransactions = Boolean(dbTx && dbTx.status === 'paid');
                            const isApiPaid = tx.status === 'PAID' || Boolean(tx.paidDate && tx.paidDate !== '-');
                            const rawIdx = activeHistoryData.indexOf(tx);
                            const isPending = !isRecordedInTransactions && (isPendingStack(rawIdx >= 0 ? rawIdx : 0) || !isApiPaid);
                            const finalStatus = isPending ? 'Pending' : 'Paid';
                            const amt = tx.paidAmount || tx.payableAmount || tx.billAmt || 0;

                            return (
                              <tr key={idx} className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                                <td className={cn(tdClass, 'font-medium text-zinc-900 dark:text-white')}>
                                  {tx.billOf || 'Electricity'}
                                </td>
                                <td className={cn(tdClass, 'whitespace-nowrap text-[13px] tabular-nums text-zinc-500 dark:text-zinc-400')}>
                                  {formatPreferredDate(tx.billDate)}
                                </td>
                                <td className={cn(tdClass, 'text-right tabular-nums text-zinc-900 dark:text-white')}>
                                  {maskCurrency(tx.billAmt, isAmountHidden)}
                                </td>
                                <td className={cn(tdClass, 'text-right text-[13px] tabular-nums')}>
                                  {diff === 0 ? (
                                    <span className="text-zinc-400 dark:text-zinc-500">-</span>
                                  ) : isFine ? (
                                    <span className="text-rose-600 dark:text-rose-400">+{maskCurrency(absDiff, isAmountHidden)}</span>
                                  ) : (
                                    <span className="text-emerald-600 dark:text-emerald-400">−{maskCurrency(absDiff, isAmountHidden)}</span>
                                  )}
                                </td>
                                <td className={cn(tdClass, 'text-right font-medium tabular-nums text-zinc-900 dark:text-white')}>
                                  {maskCurrency(amt, isAmountHidden)}
                                </td>
                                <td className={cn(tdClass, 'whitespace-nowrap text-right text-[13px] tabular-nums text-zinc-500 dark:text-zinc-400')}>
                                  {formatPreferredDate(tx.paidDate)}
                                </td>
                                <td className={cn(tdClass, 'text-right text-[13px] text-zinc-500 dark:text-zinc-400')}>
                                  {tx.merchant || '-'}
                                </td>
                                <td className={cn(tdClass, 'text-center')}>
                                  <Badge variant={isPending ? 'warning' : 'primary'}>
                                    {finalStatus}
                                  </Badge>
                                </td>
                                <td className={cn(tdClass, 'text-center')}>
                                  {isPending ? (
                                    <Button
                                      variant="outline"
                                      size="xs"
                                      onClick={() => {
                                        let neaDateIso: string | undefined;
                                        if (tx.paidDate || tx.billDate) {
                                          try {
                                            const parsed = new Date(tx.paidDate || tx.billDate);
                                            if (!isNaN(parsed.getTime())) neaDateIso = parsed.toISOString().split('T')[0];
                                          } catch {}
                                        }
                                        handleOpenMarkPaid({
                                          amount: amt,
                                          date: neaDateIso,
                                          title: `NEA Bill - ${tx.billOf || 'Electricity'}`,
                                          platform: 'NEA',
                                          merchant: tx.merchant,
                                          monthYear: tx.billOf,
                                          merchantTxnId: txnId,
                                        });
                                      }}
                                    >
                                      Mark as paid
                                    </Button>
                                  ) : (
                                    <span className="text-xs text-zinc-500 dark:text-zinc-400">Recorded</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                          {filteredData.length > 0 && (
                            <tr className="border-t border-zinc-200 font-semibold dark:border-zinc-800">
                              <td className={cn(tdClass, 'text-zinc-900 dark:text-white')}>Total</td>
                              <td className={tdClass}></td>
                              <td className={cn(tdClass, 'text-right tabular-nums text-zinc-900 dark:text-white')}>{maskCurrency(totalBill, isAmountHidden)}</td>
                              <td className={cn(tdClass, 'text-right text-[13px] tabular-nums')}>
                                {netFineRebate === 0 ? (
                                  <span className="text-zinc-400 dark:text-zinc-500">-</span>
                                ) : netFineRebate > 0 ? (
                                  <span className="text-rose-600 dark:text-rose-400">+{maskCurrency(netFineRebate, isAmountHidden)}</span>
                                ) : (
                                  <span className="text-emerald-600 dark:text-emerald-400">−{maskCurrency(Math.abs(netFineRebate), isAmountHidden)}</span>
                                )}
                              </td>
                              <td className={cn(tdClass, 'text-right tabular-nums text-zinc-900 dark:text-white')}>{maskCurrency(totalPaid, isAmountHidden)}</td>
                              <td className={tdClass}></td>
                              <td className={tdClass}></td>
                              <td className={tdClass}></td>
                              <td className={tdClass}></td>
                            </tr>
                          )}
                          {filteredData.length === 0 && (
                            <tr>
                              <td colSpan={9} className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                                No records match these filters.
                              </td>
                            </tr>
                          )}
                        </>
                      );
                    })()}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={Receipt}
                title="No statements for this year"
                description="Pick another year to see older bills."
              />
            )}
          </Card>
        </div>
      </div>
    );
  };

  const renderWorldlinkDetails = () => {
    const creds = bill.credentials as any;
    const data = worldlinkDataList?.find((d: any) => d.username === creds.username);
    const sub = data?.subscription;

    return (
      <div className="space-y-6">
        {(() => {
          const remainingDays = sub?.remaining_days !== undefined && sub?.remaining_days !== null ? Number(sub.remaining_days) : null;
          const isExpired = remainingDays !== null && remainingDays < 0;
          const expiryText = formatExpiry(remainingDays);
          return summaryCard({
            loading: loadingWorldlink && !sub,
            amountLabel: hasDue ? 'Amount due' : 'Last payment',
            status: hasDue
              ? (isExpired ? <Badge variant="destructive">Expired</Badge> : <Badge variant="warning">Due soon</Badge>)
              : <Badge variant="primary">Active</Badge>,
            note: expiryText && (
              <span
                className={cn(
                  'text-[13px]',
                  isExpired ? 'text-rose-600 dark:text-rose-400'
                    : remainingDays !== null && remainingDays <= 10 ? 'text-amber-600 dark:text-amber-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                {expiryText}
              </span>
            ),
            facts: [
              ['Username', <span key="u" className="font-code">{creds.username}</span>],
              ['Plan', sub?.pay_plan_name || '-'],
              ['Expiry date', sub?.expiry_date ? formatAppDate(sub.expiry_date, dateSystem) : '-'],
            ],
            footer: !sub && !loadingWorldlink ? (
              <p className="mt-3 text-[13px] text-zinc-500 dark:text-zinc-400">Couldn&apos;t load subscription details. Try syncing.</p>
            ) : undefined,
          });
        })()}

        {/* Payment Transactions Section */}
        {(() => {
          const allTx: any[] = [];
          if (data?.transactions?.account_payment) allTx.push(...data.transactions.account_payment);
          if (data?.transactions?.online_payment) allTx.push(...data.transactions.online_payment);
          if (Array.isArray(data?.transactions)) allTx.push(...data.transactions);
          allTx.sort((a: any, b: any) => new Date(b.date || b.transaction_date).getTime() - new Date(a.date || a.transaction_date).getTime());

          if (allTx.length === 0) return null;

          let wlAllYears: string[] = [];
          const yearsSet = new Set<string>();
          allTx.forEach(tx => {
            const d = new Date(tx.date || tx.transaction_date || tx.created_at);
            if (!isNaN(d.getTime())) {
              if (dateSystem === 'BS') {
                yearsSet.add(String(adToBs(d).year));
              } else {
                yearsSet.add(d.getFullYear().toString());
              }
            }
          });
          wlAllYears = Array.from(yearsSet).sort((a, b) => Number(b) - Number(a));
          if (wlAllYears.length === 0) {
            wlAllYears = [String(currentYear)];
          }
          const effectiveFilterYear = filterYear && wlAllYears.includes(filterYear) ? filterYear : wlAllYears[0];

          const firstRecordedIdx = allTx.findIndex((tx: any) => {
            const txnId = tx.bill_number ? String(tx.bill_number) : (tx.invoice_no ? String(tx.invoice_no) : undefined);
            const localTx = findMatchingBillTransaction(transactions, bill, {
              merchantTxnId: txnId,
              billNumber: tx.bill_number ? String(tx.bill_number) : undefined,
              invoiceNo: tx.invoice_no ? String(tx.invoice_no) : undefined,
              amount: Number(tx.credit || tx.amount || 0),
              paidDate: tx.date ? tx.date.split('T')[0] : undefined,
              periodOrMonth: tx.particular,
              username: (bill.credentials as any)?.username,
              provider: 'WorldLink'
            });
            return Boolean(localTx && localTx.status === 'paid');
          });

          const isPendingStack = (rawIdx: number) => {
            if (firstRecordedIdx === -1) {
              return rawIdx === 0;
            }
            return rawIdx < firstRecordedIdx;
          };

          const filteredTx = allTx.filter((tx: any, index: number) => {
            const txnId = tx.bill_number ? String(tx.bill_number) : (tx.invoice_no ? String(tx.invoice_no) : undefined);
            const localTx = findMatchingBillTransaction(transactions, bill, {
              merchantTxnId: txnId,
              billNumber: tx.bill_number ? String(tx.bill_number) : undefined,
              invoiceNo: tx.invoice_no ? String(tx.invoice_no) : undefined,
              amount: Number(tx.credit || tx.amount || 0),
              paidDate: tx.date ? tx.date.split('T')[0] : undefined,
              periodOrMonth: tx.particular,
              username: (bill.credentials as any)?.username,
              provider: 'WorldLink'
            });
            const isRecorded = Boolean(localTx && localTx.status === 'paid');
            const isApiPaid = tx.status === 'PAID' || tx.status === 'paid' || Boolean(tx.date);
            const rawIdx = allTx.indexOf(tx);
            const isPending = !isRecorded && (isPendingStack(rawIdx >= 0 ? rawIdx : 0) || !isApiPaid);
            const displayStatus = isPending ? 'pending' : 'paid';

            let y = '';
            const d = new Date(tx.date || tx.transaction_date || tx.created_at);
            if (!isNaN(d.getTime())) {
              y = dateSystem === 'BS' ? String(adToBs(d).year) : d.getFullYear().toString();
            }

            const yearMatch = y === effectiveFilterYear;
            const statusMatch = filterStatus === 'All' || displayStatus.toLowerCase() === filterStatus.toLowerCase();
            return yearMatch && statusMatch;
          });

          return (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <SectionHeader title="Payments" description="Account payments and renewals" />
                <div className="flex items-center gap-2">
                  <Select value={effectiveFilterYear} onValueChange={(val: any) => setFilterYear(val || wlAllYears[0])}>
                    <SelectTrigger className="w-[130px] h-9">
                      <SelectValue placeholder="Year" />
                    </SelectTrigger>
                    <SelectContent>
                      {wlAllYears.map(year => (
                        <SelectItem key={year} value={year}>{year}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={filterStatus} onValueChange={(val: any) => setFilterStatus(val || 'All')}>
                    <SelectTrigger className="w-[130px] h-9">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="All">All statuses</SelectItem>
                      <SelectItem value="paid">Paid</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="unpaid">Unpaid</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Card className="gap-0 overflow-x-auto p-0">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800">
                      <th className={thClass}>Particular</th>
                      <th className={thClass}>Date</th>
                      <th className={thClass}>Invoice no.</th>
                      <th className={thClass}>Platform</th>
                      <th className={cn(thClass, 'text-center')}>Status</th>
                      <th className={cn(thClass, 'text-right')}>Amount</th>
                      <th className={cn(thClass, 'text-center')}><span className="sr-only">Action</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {filteredTx.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                          No payments match these filters.
                        </td>
                      </tr>
                    ) : filteredTx.map((tx: any, idx: number) => {
                      const txnId = tx.bill_number ? String(tx.bill_number) : (tx.invoice_no ? String(tx.invoice_no) : undefined);
                      const localTx = findMatchingBillTransaction(transactions, bill, {
                        merchantTxnId: txnId,
                        billNumber: tx.bill_number ? String(tx.bill_number) : undefined,
                        invoiceNo: tx.invoice_no ? String(tx.invoice_no) : undefined,
                        amount: Number(tx.credit || tx.amount || 0),
                        paidDate: tx.date ? tx.date.split('T')[0] : undefined,
                        periodOrMonth: tx.particular,
                        username: (bill.credentials as any)?.username,
                        provider: 'WorldLink'
                      });
                      const isRecordedInTransactions = Boolean(localTx && localTx.status === 'paid');
                      const isApiPaid = tx.status === 'PAID' || tx.status === 'paid' || Boolean(tx.date);
                      const rawIdx = allTx.indexOf(tx);
                      const isPending = !isRecordedInTransactions && (isPendingStack(rawIdx >= 0 ? rawIdx : 0) || !isApiPaid);
                      const displayStatus = isPending ? 'Pending' : 'Paid';
                      const amt = Number(tx.credit || tx.amount || 0);

                      return (
                        <tr key={idx} className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                          <td className={cn(tdClass, 'font-medium text-zinc-900 dark:text-white')}>
                            {tx.particular || tx.description || 'Payment'}
                          </td>
                          <td className={cn(tdClass, 'whitespace-nowrap text-[13px] tabular-nums text-zinc-500 dark:text-zinc-400')}>
                            {(() => {
                              const dateStr = tx.date || tx.transaction_date || tx.created_at;
                              if (!dateStr || dateStr === '-') return '-';
                              const d = new Date(dateStr);
                              if (isNaN(d.getTime())) return dateStr;
                              if (dateSystem === 'BS') return adToBs(d).bsDateString;
                              const y = d.getFullYear();
                              const m = String(d.getMonth() + 1).padStart(2, '0');
                              const day = String(d.getDate()).padStart(2, '0');
                              return `${y}-${m}-${day}`;
                            })()}
                          </td>
                          <td className={cn(tdClass, 'whitespace-nowrap text-[13px] tabular-nums text-zinc-500 dark:text-zinc-400')}>{tx.invoice_no || '-'}</td>
                          <td className={cn(tdClass, 'capitalize text-[13px] text-zinc-500 dark:text-zinc-400')}>{tx.operator || '-'}</td>
                          <td className={cn(tdClass, 'text-center')}>
                            <Badge variant={isPending ? 'warning' : 'primary'}>
                              {displayStatus}
                            </Badge>
                          </td>
                          <td className={cn(tdClass, 'text-right font-medium tabular-nums text-zinc-900 dark:text-white')}>
                            {maskCurrency(amt, isAmountHidden)}
                          </td>
                          <td className={cn(tdClass, 'text-center')}>
                            {isPending ? (
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => {
                                  let wlDateIso: string | undefined;
                                  const dateStr = tx.date || tx.transaction_date || tx.created_at;
                                  if (dateStr) {
                                    try {
                                      const parsed = new Date(dateStr);
                                      if (!isNaN(parsed.getTime())) wlDateIso = parsed.toISOString().split('T')[0];
                                    } catch {}
                                  }
                                  handleOpenMarkPaid({
                                    amount: amt,
                                    date: wlDateIso,
                                    title: `WorldLink - ${tx.particular || 'Internet'}`,
                                    platform: 'WorldLink',
                                    merchant: tx.operator,
                                    monthYear: tx.particular,
                                    merchantTxnId: txnId,
                                  });
                                }}
                              >
                                Mark as paid
                              </Button>
                            ) : (
                              <span className="text-xs text-zinc-500 dark:text-zinc-400">Recorded</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            </div>
          );
        })()}
      </div>
    );
  };

  const renderCustomDetails = () => (
    <div className="space-y-6">
      {summaryCard({
        amountLabel: hasDue ? 'Amount due' : 'Recurring amount',
        status: dueBadge,
        facts: [
          ['Expected amount', maskCurrency(bill.amount || 0, isAmountHidden)],
          ['Provider', bill.provider || 'Custom'],
          ['Frequency', <span key="f" className="capitalize">{String((bill.credentials as any)?.frequency || 'monthly').replace('-', ' ')}</span>],
        ],
      })}

      {/* Recorded Ledger Transactions Section */}
      <div className="space-y-4">
        <SectionHeader title="Payments" description="Transactions recorded for this bill" />

        <Card className="gap-0 overflow-x-auto p-0">
          {billTx.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No payments yet"
              description="Use “Mark as paid” to record a payment for this bill."
            />
          ) : (
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className={thClass}>Title</th>
                  <th className={thClass}>Date</th>
                  <th className={thClass}>Account</th>
                  <th className={cn(thClass, 'text-center')}>Status</th>
                  <th className={cn(thClass, 'text-right')}>Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {billTx.map(tx => {
                  const acc = accounts.find(a => a.id === tx.account_id);
                  return (
                    <tr key={tx.id} className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                      <td className={cn(tdClass, 'font-medium text-zinc-900 dark:text-white')}>{tx.title}</td>
                      <td className={cn(tdClass, 'whitespace-nowrap text-[13px] tabular-nums text-zinc-500 dark:text-zinc-400')}>{formatAppDate(tx.date, dateSystem)}</td>
                      <td className={cn(tdClass, 'text-[13px] text-zinc-500 dark:text-zinc-400')}>{acc?.name || 'Account'}</td>
                      <td className={cn(tdClass, 'text-center')}>
                        <Badge variant={tx.status === 'paid' ? 'primary' : 'warning'} className="capitalize">
                          {tx.status}
                        </Badge>
                      </td>
                      <td className={cn(tdClass, 'text-right font-medium tabular-nums text-zinc-900 dark:text-white')}>
                        {maskCurrency(tx.amount, isAmountHidden)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );

  return (
    <PageLayout className="space-y-6 max-w-full">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-2" onClick={() => router.push('/bills')}>
          <ArrowLeft /> Bills
        </Button>
        <PageHeader
          title={
            <div className="flex items-center gap-3">
              <BillLogo
                billType={bill.type}
                name={bill.name}
                provider={bill.provider}
                logo={bill.logo || (bill.credentials as any)?.logo}
                size={36}
              />
              <h1 className="font-heading text-2xl font-semibold tracking-tight leading-tight text-zinc-900 dark:text-white">{bill.name}</h1>
            </div>
          }
          description={bill.type === 'nea' ? 'Nepal Electricity Authority' : bill.type === 'worldlink' ? 'WorldLink Communications' : bill.provider || 'Custom bill'}
          actions={
            <>
              {bill.type === 'nea' && (
                <Button
                  variant="outline"
                  onClick={async () => {
                    toast.add({ title: 'Syncing NEA', description: 'Checking meter history…', type: 'info' });
                    const res = await fetchNeaData(true);
                    if (res?.success) {
                      toast.add({ title: 'NEA synced', description: 'Meter and statements are up to date.', type: 'success' });
                    } else {
                      toast.add({ title: 'Sync failed', description: res?.error || 'Could not refresh NEA history.', type: 'error' });
                    }
                  }}
                  disabled={loadingNea}
                >
                  <RotateCw className={loadingNea ? 'animate-spin' : ''} /> Sync now
                </Button>
              )}
              {bill.type === 'worldlink' && (
                <Button
                  variant="outline"
                  onClick={async () => {
                    toast.add({ title: 'Syncing WorldLink', description: 'Checking subscription status…', type: 'info' });
                    const res = await fetchWorldlinkData(true);
                    if (res?.success) {
                      toast.add({ title: 'WorldLink synced', description: 'Subscription status is up to date.', type: 'success' });
                    } else {
                      toast.add({ title: 'Sync failed', description: res?.error || 'Could not refresh WorldLink.', type: 'error' });
                    }
                  }}
                  disabled={loadingWorldlink}
                >
                  <RotateCw className={loadingWorldlink ? 'animate-spin' : ''} /> Sync now
                </Button>
              )}
              {billPrefillInfo?.hasDue && (
                <Button onClick={() => handleOpenMarkPaid(billPrefillInfo || undefined)}>
                  <CheckCircle2 /> Mark as paid
                </Button>
              )}
            </>
          }
        />
      </div>

      {bill.type === 'nea' ? renderNeaDetails() : bill.type === 'worldlink' ? renderWorldlinkDetails() : renderCustomDetails()}

      <MarkBillPaidModal
        isOpen={isMarkPaidOpen}
        onClose={() => {
          setIsMarkPaidOpen(false);
          setMarkPaidPrefill(null);
        }}
        bill={bill}
        prefill={markPaidPrefill}
      />
    </PageLayout>
  );
}
