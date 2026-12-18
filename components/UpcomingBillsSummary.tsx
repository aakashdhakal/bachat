"use client";

import React, { useEffect } from "react";
import { useBudget } from "@/lib/context/BudgetContext";
import {
	Card,
	CardHeader,
	CardTitle,
	CardDescription,
	CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn, maskCurrency } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { formatAppDate } from "@/lib/utils/nepaliDate";
import { ChevronRight, Receipt } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { BillLogo } from "./BillLogo";
import { findMatchingBillTransaction } from "@/lib/utils/billTransactionMatcher";

export function UpcomingBillsSummary() {
	const {
		bills,
		dateSystem,
		isLoading,
		isAmountHidden,
		neaDataList,
		worldlinkDataList,
		transactions,
		fetchNeaData,
		fetchWorldlinkData,
	} = useBudget();

	// Ensure fresh utility data if bills are present
	useEffect(() => {
		if (
			bills.some((b) => b.type === "nea") &&
			(!neaDataList || neaDataList.length === 0)
		) {
			fetchNeaData();
		}
		if (
			bills.some((b) => b.type === "worldlink") &&
			(!worldlinkDataList || worldlinkDataList.length === 0)
		) {
			fetchWorldlinkData();
		}
	}, [bills]);

	// Helper for real bill amount and status lookup
	const getBillRealData = (bill: any) => {
		// 1. NEA Utility Bill
		if (bill.type === "nea") {
			const creds = bill.credentials as any;
			const neaData =
				neaDataList?.find(
					(d: any) =>
						(creds?.sc_no &&
							d.sc_no === creds.sc_no &&
							d.consumer_id === creds.consumer_id) ||
						d.sc_no === bill.credentials?.sc_no,
				) || neaDataList?.[0];

			const latestRecord =
				neaData?.history?.[0] ||
				(neaData?.lastPaidAmount ?
					{ paidAmount: neaData.lastPaidAmount, billOf: "Recent" }
				:	null);
			const latestTxnId =
				latestRecord?.merchantTxnId && latestRecord.merchantTxnId !== "-" ?
					latestRecord.merchantTxnId
				:	undefined;

			const payable =
				neaData ?
					typeof neaData.payableAmount === "number" ?
						neaData.payableAmount
					:	parseFloat(neaData.payableAmount || "0")
				:	0;

			const dbTx = findMatchingBillTransaction(transactions, bill, {
				merchantTxnId: latestTxnId,
				amount:
					latestRecord?.paidAmount ||
					latestRecord?.payableAmount ||
					payable,
				paidDate: latestRecord?.paidDate,
				billDate: latestRecord?.billDate,
				periodOrMonth: latestRecord?.billOf,
				consumerId: creds?.consumer_id,
				scNo: creds?.sc_no,
				provider: "NEA",
			});

			const isLatestRecordedPaid = Boolean(dbTx && dbTx.status === "paid");

			const isPending =
				payable > 0 ||
				!isLatestRecordedPaid ||
				(dbTx ? dbTx.status === "pending" : false);

			const amountToDisplay =
				payable > 0 ? payable
				: dbTx ? dbTx.amount
				: latestRecord?.paidAmount ||
					latestRecord?.payableAmount ||
					latestRecord?.billAmt ||
					neaData?.lastPaidAmount ||
					bill.amount ||
					0;

			return {
				amount: amountToDisplay,
				isPaid: !isPending,
				status: isPending ? "pending" : "paid",
				dueDate: bill.dueDate,
				providerLabel: "Nepal Electricity Authority",
				remainingDays: null,
			};
		}

		// 2. WorldLink Internet Bill
		if (bill.type === "worldlink") {
			const creds = bill.credentials as any;
			const wlData =
				worldlinkDataList?.find((d: any) => d.username === creds?.username) ||
				worldlinkDataList?.[0];

			const subscription = wlData?.subscription;
			const rawDays = subscription?.remaining_days;
			const remainingDays =
				rawDays !== undefined && rawDays !== null ?
					parseInt(String(rawDays), 10)
				:	null;

			const allTx = [
				...(wlData?.transactions?.account_payment || []),
				...(wlData?.transactions?.online_payment || []),
				...(Array.isArray(wlData?.transactions) ? wlData.transactions : []),
			].sort((a: any, b: any) => {
				const timeA = new Date(
					a.date || a.transaction_date || a.created_at || 0,
				).getTime();
				const timeB = new Date(
					b.date || b.transaction_date || b.created_at || 0,
				).getTime();
				return timeB - timeA;
			});
			const latestTx = allTx[0];
			const txnId =
				latestTx?.bill_number ? String(latestTx.bill_number)
				: latestTx?.invoice_no ? String(latestTx.invoice_no)
				: latestTx?.transaction_id ? String(latestTx.transaction_id)
				: undefined;

			const dbTx = findMatchingBillTransaction(transactions, bill, {
				merchantTxnId: txnId,
				billNumber:
					latestTx?.bill_number ?
						String(latestTx.bill_number)
					:	undefined,
				invoiceNo:
					latestTx?.invoice_no ?
						String(latestTx.invoice_no)
					:	undefined,
				amount: Number(
					latestTx?.credit || latestTx?.amount || bill.amount || 0,
				),
				paidDate: latestTx?.date ? latestTx.date.split("T")[0] : undefined,
				periodOrMonth: latestTx?.particular,
				username: creds?.username,
				provider: "WorldLink",
			});

			const isLatestRecordedPaid = Boolean(dbTx && dbTx.status === "paid");

			const isPending =
				!isLatestRecordedPaid ||
				(dbTx ? dbTx.status === "pending" : false) ||
				(remainingDays !== null ? remainingDays <= 10 : false);

			const amountToDisplay =
				dbTx ?
					dbTx.amount
				:	Number(latestTx?.credit || latestTx?.amount || bill.amount || 0);

			return {
				amount: amountToDisplay,
				isPaid: !isPending,
				status:
					isPending ?
						remainingDays !== null && remainingDays <= 0 ?
							"expired"
						:	"pending"
					:	"paid",
				dueDate:
					subscription?.expiry_date || subscription?.expires_on || bill.dueDate,
				providerLabel: "WorldLink Communications",
				remainingDays,
			};
		}

		// 3. Custom Scheduled Bills
		const matchedTx = findMatchingBillTransaction(transactions, bill, {
			amount: bill.amount,
			billName: bill.name,
			provider: bill.provider,
		});
		const isPaid = Boolean(matchedTx && matchedTx.status === "paid");
		const isPending =
			!isPaid || (matchedTx ? matchedTx.status === "pending" : false);

		return {
			amount: matchedTx?.status === "pending" ? matchedTx.amount : bill.amount || 0,
			isPaid,
			status: isPaid ? "paid" : "pending",
			dueDate: bill.dueDate,
			providerLabel: bill.provider || bill.name,
			remainingDays: null,
		};
	};

	// Process and sort bills: strictly prioritize pending/unpaid bills first, limited to 5
	const processedBills = bills
		.map((b) => ({
			bill: b,
			...getBillRealData(b),
		}))
		.sort((a, b) => {
			const aPending = !a.isPaid;
			const bPending = !b.isPaid;
			if (aPending && !bPending) return -1;
			if (!aPending && bPending) return 1;
			if (aPending && bPending) {
				return (b.amount || 0) - (a.amount || 0);
			}
			return (
				new Date(b.dueDate || 0).getTime() - new Date(a.dueDate || 0).getTime()
			);
		});

	const displayBills = processedBills.slice(0, 5);
	const pendingBills = processedBills.filter((b) => !b.isPaid);
	const pendingCount = pendingBills.length;
	const totalDueAmount = pendingBills.reduce(
		(sum, b) => sum + (b.amount || 0),
		0,
	);

	return (
		<Card>
			<CardHeader className="flex-row items-start justify-between gap-4">
				<div className="space-y-1">
					<CardTitle>Bills</CardTitle>
					<CardDescription>
						{isLoading ?
							"Checking your bills…"
						: pendingCount > 0 ?
							<>
								<span className="font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
									{maskCurrency(totalDueAmount, isAmountHidden)}
								</span>{" "}
								due across {pendingCount} bill{pendingCount === 1 ? "" : "s"}
							</>
						: bills.length > 0 ?
							"All bills paid"
						:	"Utilities and subscriptions"}
					</CardDescription>
				</div>
				<Link
					href="/bills"
					className="inline-flex shrink-0 items-center gap-0.5 text-[13px] font-medium text-emerald-700 hover:underline underline-offset-4 dark:text-emerald-400">
					View all
					<ChevronRight className="h-4 w-4" aria-hidden />
				</Link>
			</CardHeader>

			<CardContent>
				{isLoading ?
					<div className="divide-y divide-zinc-100 dark:divide-zinc-800">
						{[...Array(3)].map((_, i) => (
							<div
								key={i}
								className="flex items-center justify-between gap-3 py-3 animate-pulse">
								<div className="flex items-center gap-3">
									<div className="h-8 w-8 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
									<div className="space-y-1.5">
										<div className="h-3.5 w-24 rounded bg-zinc-100 dark:bg-zinc-800" />
										<div className="h-3 w-16 rounded bg-zinc-100 dark:bg-zinc-800" />
									</div>
								</div>
								<div className="h-4 w-16 rounded bg-zinc-100 dark:bg-zinc-800" />
							</div>
						))}
					</div>
				: displayBills.length === 0 ?
					<EmptyState
						icon={Receipt}
						title="No bills yet"
						description="Add NEA electricity, WorldLink internet or any recurring bill."
						className="py-8"
						action={
							<Link
								href="/bills"
								className="text-sm font-medium text-emerald-700 hover:underline underline-offset-4 dark:text-emerald-400">
								Add a bill
							</Link>
						}
					/>
				:	<div className="-mx-2 max-h-[280px] divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800">
						{displayBills.map(
							({
								bill,
								amount,
								isPaid,
								dueDate,
								providerLabel,
								remainingDays,
							}) => {
								const isWlink = bill.type === "worldlink";
								const hasDays =
									isWlink &&
									typeof remainingDays === "number" &&
									!isNaN(remainingDays);
								const daysCount =
									typeof remainingDays === "number" ? remainingDays : 0;

								let badgeVariant: "primary" | "warning" | "destructive" =
									isPaid ? "primary" : "warning";
								let badgeLabel = isPaid ? "Paid" : "Due";

								if (hasDays) {
									if (daysCount > 10) {
										badgeVariant = "primary";
										badgeLabel = "Active";
									} else if (daysCount > 0) {
										badgeVariant = "warning";
										badgeLabel = "Due soon";
									} else {
										badgeVariant = "destructive";
										badgeLabel = "Expired";
									}
								}

								const subline =
									hasDays ?
										daysCount > 1 ? `Expires in ${daysCount} days`
										: daysCount === 1 ? "Expires tomorrow"
										: daysCount === 0 ? "Expires today"
										: `Expired ${Math.abs(daysCount)} day${Math.abs(daysCount) === 1 ? "" : "s"} ago`
									: dueDate ? `Due ${formatAppDate(dueDate, dateSystem)}`
									: providerLabel;

								return (
									<Link
										key={bill.id}
										href={`/bills/${bill.id}`}
										className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
										<div className="flex min-w-0 items-center gap-3">
											<div className="flex h-8 w-8 shrink-0 items-center justify-center">
												{bill.type === "nea" ?
													<Image
														unoptimized
														src="/logos/nea.png"
														alt="NEA"
														width={32}
														height={32}
														className="object-contain"
													/>
												: bill.type === "worldlink" ?
													<Image
														unoptimized
														src="/logos/worldlink.png"
														alt="WorldLink"
														width={32}
														height={32}
														className="object-contain"
													/>
												:	<BillLogo
														billType={bill.type}
														logo={bill.logo || (bill.credentials as any)?.logo}
														name={bill.name}
														provider={bill.provider}
														size={32}
													/>
												}
											</div>

											<div className="min-w-0">
												<p className="truncate text-sm font-medium text-zinc-900 dark:text-white">
													{bill.name}
												</p>
												<p
													className={cn(
														"truncate text-xs",
														hasDays && daysCount <= 0 ? "text-rose-600 dark:text-rose-400"
														: hasDays && daysCount <= 10 ? "text-amber-600 dark:text-amber-400"
														: "text-zinc-500 dark:text-zinc-400",
													)}>
													{subline}
												</p>
											</div>
										</div>

										<div className="flex shrink-0 flex-col items-end gap-1 pl-2">
											<span className="text-sm font-medium tabular-nums text-zinc-900 dark:text-white">
												{maskCurrency(amount, isAmountHidden)}
											</span>
											<Badge variant={badgeVariant}>{badgeLabel}</Badge>
										</div>
									</Link>
								);
							},
						)}
					</div>
				}
			</CardContent>
		</Card>
	);
}
