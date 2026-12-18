"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useBudget } from "@/lib/context/BudgetContext";
import { PageLayout } from "@/components/PageLayout";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import {
	Receipt,
	Plus,
	Trash2,
	RefreshCcw,
	Loader2,
	Settings2,
} from "lucide-react";
import Image from "next/image";
import { NEA_LOCATIONS } from "@/lib/nea_locations";
import { Bill } from "@/lib/types/budget";
import {
	MarkBillPaidModal,
	MarkBillPaidPrefill,
} from "@/components/MarkBillPaidModal";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { maskCurrency, cn } from "@/lib/utils";
import { formatAppDate } from "@/lib/utils/nepaliDate";
import { BillLogo } from "@/components/BillLogo";
import { BillLogoPicker } from "@/components/BillLogoPicker";
import { findMatchingBillTransaction } from "@/lib/utils/billTransactionMatcher";

/** "Expires in 4 days" / "Expired 2 days ago" from a remaining-days count. */
function formatExpiry(days: number | null): string | null {
	if (days === null || isNaN(days)) return null;
	if (days > 1) return `Expires in ${days} days`;
	if (days === 1) return "Expires tomorrow";
	if (days === 0) return "Expires today";
	const ago = Math.abs(days);
	return `Expired ${ago} day${ago === 1 ? "" : "s"} ago`;
}

function BillFact({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<div className="flex items-center justify-between gap-3">
			<dt className="shrink-0 text-zinc-500 dark:text-zinc-400">{label}</dt>
			<dd className="min-w-0 truncate text-right font-medium text-zinc-900 dark:text-zinc-100">
				{children}
			</dd>
		</div>
	);
}

export default function BillsPage() {
	const router = useRouter();
	const {
		bills,
		addBill,
		updateBill,
		deleteBill,
		transactions,
		fetchNeaData,
		loadingNea,
		neaDataList,
		worldlinkDataList,
		loadingWorldlink,
		fetchWorldlinkData,
		dateSystem,
		isAmountHidden,
	} = useBudget();

	// Add Bill Modal State
	const [isAddBillOpen, setIsAddBillOpen] = useState(false);
	const [addBillStep, setAddBillStep] = useState<
		"select" | "custom" | "nea" | "worldlink"
	>("select");
	const [adding, setAdding] = useState(false);
	const [addErrors, setAddErrors] = useState<Record<string, string>>({});

	// Custom Form States
	const [name, setName] = useState("");
	const [amount, setAmount] = useState("");
	const [provider, setProvider] = useState("");
	const [customLogo, setCustomLogo] = useState("");
	const [customFrequency, setCustomFrequency] = useState("monthly");

	// NEA Form States
	const [neaLocation, setNeaLocation] = useState(
		NEA_LOCATIONS[0]?.value || "243",
	);
	const [neaScNo, setNeaScNo] = useState("");
	const [neaConsumerId, setNeaConsumerId] = useState("");

	// WorldLink Form States
	const [worldlinkUsername, setWorldlinkUsername] = useState("");
	const [worldlinkPassword, setWorldlinkPassword] = useState("");

	// Mark Paid Modal State
	const [isMarkPaidOpen, setIsMarkPaidOpen] = useState(false);
	const [markPaidBill, setMarkPaidBill] = useState<Bill | null>(null);
	const [markPaidPrefill, setMarkPaidPrefill] =
		useState<MarkBillPaidPrefill | null>(null);

	// Delete Confirmation State
	const [pendingDeleteBill, setPendingDeleteBill] = useState<{
		id: string;
		name: string;
	} | null>(null);
	const [isDeleting, setIsDeleting] = useState(false);

	const handleOpenMarkPaid = (bill: Bill, prefill?: MarkBillPaidPrefill) => {
		setMarkPaidBill(bill);
		setMarkPaidPrefill(prefill || null);
		setIsMarkPaidOpen(true);
	};

	const handleConfirmDelete = async () => {
		if (!pendingDeleteBill) return;
		setIsDeleting(true);
		try {
			await deleteBill(pendingDeleteBill.id);
			toast.add({
				title: "Bill deleted",
				description: `"${pendingDeleteBill.name}" has been removed.`,
				type: "success",
			});
			setPendingDeleteBill(null);
		} catch (err: any) {
			toast.add({
				title: "Couldn't delete bill",
				description: err.message || "Could not delete bill.",
				type: "error",
			});
		} finally {
			setIsDeleting(false);
		}
	};

	// Edit Config Modal State
	const [editBill, setEditBill] = useState<Bill | null>(null);
	const [editNeaLocation, setEditNeaLocation] = useState("");
	const [editNeaScNo, setEditNeaScNo] = useState("");
	const [editNeaConsumerId, setEditNeaConsumerId] = useState("");
	const [editWlUsername, setEditWlUsername] = useState("");
	const [editWlPassword, setEditWlPassword] = useState("");
	const [editCustomName, setEditCustomName] = useState("");
	const [editCustomAmount, setEditCustomAmount] = useState("");
	const [editCustomProvider, setEditCustomProvider] = useState("");
	const [editCustomFrequency, setEditCustomFrequency] = useState("monthly");
	const [editCustomLogo, setEditCustomLogo] = useState("");
	const [editSaving, setEditSaving] = useState(false);
	const [editErrors, setEditErrors] = useState<Record<string, string>>({});

	// Filter state
	const [filterTab, setFilterTab] = useState<"all" | "pending" | "paid">("all");

	// Auto-fetch connected services on mount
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

	const getNeaLocationLabel = (value: string) => {
		return NEA_LOCATIONS.find((l) => l.value === value)?.label || value;
	};

	const handleSaveBill = async () => {
		const newErrors: Record<string, string> = {};

		if (addBillStep === "nea") {
			if (!neaLocation)
				newErrors.neaLocation = "Please select an NEA counter location.";
			if (!neaScNo.trim()) newErrors.neaScNo = "Please enter your SC number.";
			if (!neaConsumerId.trim())
				newErrors.neaConsumerId = "Please enter your Consumer ID.";
		} else if (addBillStep === "worldlink") {
			if (!worldlinkUsername.trim())
				newErrors.worldlinkUsername = "Please enter your WorldLink username.";
			if (!worldlinkPassword)
				newErrors.worldlinkPassword = "Please enter your WorldLink password.";
		} else if (addBillStep === "custom") {
			if (!name.trim()) newErrors.name = "Please enter a bill name.";
			const numAmount = parseFloat(amount);
			if (!amount || isNaN(numAmount) || numAmount <= 0) {
				newErrors.amount = "Please enter a valid amount greater than 0.";
			}
		}

		if (Object.keys(newErrors).length > 0) {
			setAddErrors(newErrors);
			toast.add({
				title: "Check the form",
				description: Object.values(newErrors)[0],
				type: "error",
			});
			return;
		}

		setAdding(true);
		try {
			if (addBillStep === "nea") {
				await addBill({
					name: "NEA Electricity",
					type: "nea",
					credentials: {
						location: neaLocation,
						sc_no: neaScNo.trim(),
						consumer_id: neaConsumerId.trim(),
					},
					status: "pending",
				});
				fetchNeaData(true);
				toast.add({
					title: "NEA bill added",
					description: "Syncing meter and due details…",
					type: "success",
				});
			} else if (addBillStep === "worldlink") {
				await addBill({
					name: "WorldLink Internet",
					type: "worldlink",
					credentials: {
						username: worldlinkUsername.trim(),
						password: worldlinkPassword,
					},
					status: "pending",
				});
				fetchWorldlinkData(true);
				toast.add({
					title: "WorldLink bill added",
					description: "Syncing subscription…",
					type: "success",
				});
			} else if (addBillStep === "custom") {
				await addBill({
					name: name.trim(),
					type: "custom",
					amount: parseFloat(amount),
					provider: provider.trim() || name.trim(),
					credentials: { frequency: customFrequency, logo: customLogo },
					logo: customLogo,
					dueDate: new Date().toISOString(),
					status: "pending",
				});
				toast.add({
					title: "Bill added",
					description: `Added "${name}" to your bills.`,
					type: "success",
				});
			}
			setIsAddBillOpen(false);
			resetForms();
		} catch (err: any) {
			toast.add({
				title: "Couldn't add bill",
				description: err.message || "An error occurred while saving the bill.",
				type: "error",
			});
		} finally {
			setAdding(false);
		}
	};

	const resetForms = () => {
		setAddBillStep("select");
		setName("");
		setAmount("");
		setProvider("");
		setCustomLogo("");
		setNeaLocation(NEA_LOCATIONS[0]?.value || "243");
		setNeaScNo("");
		setNeaConsumerId("");
		setWorldlinkUsername("");
		setWorldlinkPassword("");
		setCustomFrequency("monthly");
		setAddErrors({});
	};

	const openEditConfig = (bill: Bill) => {
		setEditBill(bill);
		setEditErrors({});
		const creds = bill.credentials as any;
		if (bill.type === "nea") {
			setEditNeaLocation(creds?.location || "");
			setEditNeaScNo(creds?.sc_no || "");
			setEditNeaConsumerId(creds?.consumer_id || "");
		} else if (bill.type === "worldlink") {
			setEditWlUsername(creds?.username || "");
			setEditWlPassword(creds?.password || "");
		} else if (bill.type === "custom") {
			setEditCustomName(bill.name || "");
			setEditCustomAmount(bill.amount ? String(bill.amount) : "");
			setEditCustomProvider(bill.provider || "");
			setEditCustomFrequency(creds?.frequency || "monthly");
			setEditCustomLogo(creds?.logo || (bill as any).logo || "");
		}
	};

	const handleSaveEditConfig = async () => {
		if (!editBill) return;
		const newErrors: Record<string, string> = {};

		if (editBill.type === "nea") {
			if (!editNeaLocation)
				newErrors.editNeaLocation = "Please select an NEA location.";
			if (!editNeaScNo.trim())
				newErrors.editNeaScNo = "Please enter your SC number.";
			if (!editNeaConsumerId.trim())
				newErrors.editNeaConsumerId = "Please enter your Consumer ID.";
		} else if (editBill.type === "worldlink") {
			if (!editWlUsername.trim())
				newErrors.editWlUsername = "Please enter your WorldLink username.";
		} else if (editBill.type === "custom") {
			if (!editCustomName.trim())
				newErrors.editCustomName = "Please enter a bill name.";
			const numAmt = parseFloat(editCustomAmount);
			if (!editCustomAmount || isNaN(numAmt) || numAmt <= 0) {
				newErrors.editCustomAmount = "Please enter a valid amount.";
			}
		}

		if (Object.keys(newErrors).length > 0) {
			setEditErrors(newErrors);
			toast.add({
				title: "Check the form",
				description: Object.values(newErrors)[0],
				type: "error",
			});
			return;
		}

		setEditSaving(true);
		try {
			if (editBill.type === "nea") {
				await updateBill(editBill.id, {
					credentials: {
						location: editNeaLocation,
						sc_no: editNeaScNo.trim(),
						consumer_id: editNeaConsumerId.trim(),
					},
				});
				fetchNeaData(true);
			} else if (editBill.type === "worldlink") {
				const currentCreds = (editBill.credentials as any) || {};
				await updateBill(editBill.id, {
					credentials: {
						username: editWlUsername.trim(),
						password: editWlPassword || currentCreds.password,
					},
				});
				fetchWorldlinkData(true);
			} else if (editBill.type === "custom") {
				await updateBill(editBill.id, {
					name: editCustomName.trim(),
					amount: parseFloat(editCustomAmount),
					provider: editCustomProvider.trim() || editCustomName.trim(),
					credentials: {
						frequency: editCustomFrequency,
						logo: editCustomLogo,
					},
					logo: editCustomLogo,
				});
			}

			toast.add({
				title: "Bill updated",
				description: "Bill details updated successfully.",
				type: "success",
			});
			setEditBill(null);
		} catch (err: any) {
			toast.add({
				title: "Couldn't update bill",
				description: err.message || "Failed to update bill configuration.",
				type: "error",
			});
		} finally {
			setEditSaving(false);
		}
	};

	// ── Compute Total Due and Metrics ──
	const { totalDue, pendingBillsCount, paidBillsCount, totalProjected } =
		useMemo(() => {
			let dueSum = 0;
			let pendingCount = 0;
			let paidCount = 0;
			let projectedSum = 0;

			bills.forEach((bill) => {
				if (bill.type === "nea") {
					const creds = bill.credentials as any;
					const data = neaDataList?.find(
						(d: any) =>
							d.sc_no === creds?.sc_no && d.consumer_id === creds?.consumer_id,
					);
					const payableAmount = data?.payableAmount || 0;
					const latestRecord =
						data?.history?.[0] ||
						(data?.lastPaidAmount ?
							{ paidAmount: data.lastPaidAmount, billOf: "Recent" }
						:	null);
					const latestTxnId =
						latestRecord?.merchantTxnId && latestRecord.merchantTxnId !== "-" ?
							latestRecord.merchantTxnId
						:	undefined;

					const dbTx = findMatchingBillTransaction(transactions, bill, {
						merchantTxnId: latestTxnId,
						amount:
							latestRecord?.paidAmount ||
							latestRecord?.payableAmount ||
							payableAmount,
						paidDate: latestRecord?.paidDate,
						billDate: latestRecord?.billDate,
						periodOrMonth: latestRecord?.billOf,
						consumerId: creds?.consumer_id,
						scNo: creds?.sc_no,
						provider: "NEA",
					});

					const isLatestRecordedPaid = Boolean(dbTx && dbTx.status === "paid");

					// If payable amount > 0, or not found in recorded transactions, or status pending -> hasDue
					const isPending =
						payableAmount > 0 ||
						!isLatestRecordedPaid ||
						(dbTx ? dbTx.status === "pending" : false);
					const amt =
						payableAmount > 0 ? payableAmount
						: dbTx ? dbTx.amount
						: latestRecord?.paidAmount ||
							latestRecord?.payableAmount ||
							latestRecord?.billAmt ||
							bill.amount ||
							0;

					projectedSum += amt;
					if (isPending && amt > 0) {
						dueSum += amt;
						pendingCount++;
					} else {
						paidCount++;
					}
				} else if (bill.type === "worldlink") {
					const creds = bill.credentials as any;
					const data = worldlinkDataList?.find(
						(d: any) => d.username === creds?.username,
					);
					const subscription = data?.subscription;
					const remainingDays =
						(
							subscription?.remaining_days !== undefined &&
							subscription?.remaining_days !== null
						) ?
							Number(subscription.remaining_days)
						:	null;

					const allTx = [
						...(data?.transactions?.account_payment || []),
						...(data?.transactions?.online_payment || []),
						...(Array.isArray(data?.transactions) ? data.transactions : []),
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
					const amt =
						dbTx ?
							dbTx.amount
						:	Number(latestTx?.credit || latestTx?.amount || bill.amount || 0);

					// Detect billing cycle from plan name or transaction gaps
					let wlMonths = 1;
					const planName = (subscription?.pay_plan_name || "").toLowerCase();
					if (/year|annual|12\s*month|12m/i.test(planName)) {
						wlMonths = 12;
					} else if (/semi.?ann|6\s*month|6m/i.test(planName)) {
						wlMonths = 6;
					} else if (/quarter|3\s*month|3m/i.test(planName)) {
						wlMonths = 3;
					} else if (allTx.length >= 2) {
						const t1 = new Date(allTx[0].date || allTx[0].transaction_date || allTx[0].created_at || 0).getTime();
						const t2 = new Date(allTx[1].date || allTx[1].transaction_date || allTx[1].created_at || 0).getTime();
						const gapDays = (t1 - t2) / (1000 * 60 * 60 * 24);
						if (gapDays > 180) wlMonths = 12;
						else if (gapDays > 90) wlMonths = 6;
						else if (gapDays > 45) wlMonths = 3;
					}

					const monthlyAmt = amt / wlMonths;
					projectedSum += monthlyAmt;
					if (isPending && amt > 0) {
						dueSum += amt;
						pendingCount++;
					} else {
						paidCount++;
					}
				} else {
					// Custom Bill
					const matchedTx = findMatchingBillTransaction(transactions, bill, {
						amount: bill.amount,
						billName: bill.name,
						provider: bill.provider,
					});

					const isPaid = Boolean(matchedTx && matchedTx.status === "paid");
					const isPending = !isPaid || (matchedTx ? matchedTx.status === "pending" : false);
					const amt = matchedTx?.status === "pending" ? matchedTx.amount : bill.amount || 0;

					const creds = bill.credentials as any;
					const frequency = creds?.frequency || "monthly";
					const freqDivisor =
						frequency === "yearly" ? 12
						: frequency === "semi-annually" ? 6
						: frequency === "quarterly" ? 3
						: 1;

					projectedSum += (bill.amount || 0) / freqDivisor;
					if (isPending && amt > 0) {
						dueSum += amt;
						pendingCount++;
					} else {
						paidCount++;
					}
				}
			});

			return {
				totalDue: dueSum,
				pendingBillsCount: pendingCount,
				paidBillsCount: paidCount,
				totalProjected: projectedSum,
			};
		}, [bills, neaDataList, worldlinkDataList, transactions]);

	// ── Shared card pieces ──
	const cardActions = (
		bill: Bill,
		opts: { onSync?: (e: React.MouseEvent) => void; syncing?: boolean; editable?: boolean },
	) => (
		<div className="ml-auto flex items-center gap-0.5">
			{opts.editable && (
				<Button
					variant="ghost"
					size="icon-sm"
					onClick={(e) => {
						e.stopPropagation();
						openEditConfig(bill);
					}}
					aria-label="Edit bill settings"
					title="Edit bill settings">
					<Settings2 />
				</Button>
			)}
			{opts.onSync && (
				<Button
					variant="ghost"
					size="icon-sm"
					onClick={opts.onSync}
					disabled={opts.syncing}
					aria-label="Sync now"
					title="Sync now">
					<RefreshCcw className={opts.syncing ? "animate-spin" : ""} />
				</Button>
			)}
			<Button
				variant="ghost"
				size="icon-sm"
				onClick={(e) => {
					e.stopPropagation();
					setPendingDeleteBill({
						id: bill.id,
						name:
							bill.name ||
							(bill.type === "nea" ? "NEA Electricity"
							: bill.type === "worldlink" ? "WorldLink Internet"
							: ""),
					});
				}}
				aria-label="Delete bill"
				title="Delete bill">
				<Trash2 />
			</Button>
		</div>
	);

	const cardShell = (bill: Bill, children: React.ReactNode) => (
		<Card
			key={bill.id}
			role="link"
			tabIndex={0}
			onClick={() => router.push(`/bills/${bill.id}`)}
			onKeyDown={(e) => {
				if (e.key === "Enter") router.push(`/bills/${bill.id}`);
			}}
			className="cursor-pointer justify-between hover:border-zinc-300 dark:hover:border-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40">
			{children}
		</Card>
	);

	const cardHeading = (
		logo: React.ReactNode,
		title: React.ReactNode,
		subtitle: React.ReactNode,
		status: React.ReactNode,
	) => (
		<div className="flex items-start gap-3">
			<div className="flex h-9 w-9 shrink-0 items-center justify-center">
				{logo}
			</div>
			<div className="min-w-0 flex-1">
				<h3 className="truncate text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">
					{title}
				</h3>
				<p className="mt-0.5 truncate text-[13px] text-zinc-500 dark:text-zinc-400">
					{subtitle}
				</p>
			</div>
			<div className="shrink-0">{status}</div>
		</div>
	);

	const amountBlock = (
		label: string,
		value: number,
		note?: React.ReactNode,
	) => (
		<div>
			<p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
			<p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
				{maskCurrency(value, isAmountHidden)}
			</p>
			{note}
		</div>
	);

	// ── NEA Card ──
	const renderNeaCard = (bill: Bill) => {
		const creds = bill.credentials as any;
		const data = neaDataList?.find(
			(d: any) =>
				d.sc_no === creds.sc_no && d.consumer_id === creds.consumer_id,
		);

		const payableAmountFromApi = data?.payableAmount || 0;
		const latestRecord =
			data?.history?.[0] ||
			(data?.lastPaidAmount ?
				{
					paidAmount: data.lastPaidAmount,
					billOf: data?.lastPaidDate || "Recent",
				}
			:	null);
		const latestTxnId =
			latestRecord?.merchantTxnId && latestRecord.merchantTxnId !== "-" ?
				latestRecord.merchantTxnId
			:	undefined;

		const dbTx = findMatchingBillTransaction(transactions, bill, {
			merchantTxnId: latestTxnId,
			amount:
				latestRecord?.paidAmount ||
				latestRecord?.payableAmount ||
				payableAmountFromApi,
			paidDate: latestRecord?.paidDate,
			billDate: latestRecord?.billDate,
			periodOrMonth: latestRecord?.billOf,
			consumerId: creds?.consumer_id,
			scNo: creds?.sc_no,
			provider: "NEA",
		});

		const isSyncing = Boolean(loadingNea && !data && !dbTx);
		const isLatestRecordedPaid = Boolean(dbTx && dbTx.status === "paid");
		const isPending =
			payableAmountFromApi > 0 ||
			!isLatestRecordedPaid ||
			(dbTx ? dbTx.status === "pending" : false);
		const amountToPay =
			payableAmountFromApi > 0 ? payableAmountFromApi
			: dbTx ? dbTx.amount
			: latestRecord?.paidAmount ||
				latestRecord?.payableAmount ||
				latestRecord?.billAmt ||
				bill.amount ||
				0;

		const lastPaidRaw =
			latestRecord?.billDate ||
			latestRecord?.paymentDate ||
			data?.lastPaidDate ||
			latestRecord?.billOf;
		const hasLastPaid = Boolean(
			lastPaidRaw || latestRecord || data?.lastPaidAmount,
		);
		const lastPaidLabel =
			lastPaidRaw ? formatAppDate(lastPaidRaw, dateSystem) : "Recent";

		const customerName =
			data?.customerName && data.customerName !== "Unknown" ?
				data.customerName
			:	creds?.customerName || bill.name || "NEA Consumer";

		return cardShell(
			bill,
			<>
				{cardHeading(
					<Image
						src="/logos/nea.png"
						alt="NEA"
						width={36}
						height={36}
						className="object-contain"
					/>,
					"NEA Electricity",
					getNeaLocationLabel(creds.location),
					isSyncing ? null
					: isPending ?
						<Badge variant="warning">Due</Badge>
					:	<Badge variant="primary">Paid</Badge>,
				)}

				{isSyncing ?
					<div className="space-y-2" aria-label="Syncing meter">
						<div className="h-3 w-20 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
						<div className="h-7 w-32 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
						<p className="flex items-center gap-1.5 text-xs text-zinc-500">
							<Loader2 className="size-3.5 animate-spin" /> Syncing meter…
						</p>
					</div>
				:	amountBlock(isPending ? "Amount due" : "Last payment", amountToPay)}

				<dl className="space-y-2 text-[13px]">
					<BillFact label="Customer">{customerName}</BillFact>
					<BillFact label="SC no. / ID">
						{creds.sc_no} · {creds.consumer_id}
					</BillFact>
					{hasLastPaid && <BillFact label="Last paid">{lastPaidLabel}</BillFact>}
				</dl>

				<div className="flex items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
					{isPending && !isSyncing && (
						<Button
							variant="outline"
							size="sm"
							onClick={(e) => {
								e.stopPropagation();
								const neaDateRaw =
									latestRecord?.paymentDate ||
									latestRecord?.billDate ||
									data?.lastPaidDate;
								let neaDateIso: string | undefined;
								if (neaDateRaw) {
									try {
										const parsed = new Date(neaDateRaw);
										if (!isNaN(parsed.getTime())) {
											neaDateIso = parsed.toISOString().split("T")[0];
										}
									} catch (err) {}
								}
								handleOpenMarkPaid(bill, {
									amount: amountToPay,
									date: neaDateIso,
									title: `NEA Bill - ${latestRecord?.billOf || "Due Amount"}`,
									platform: "NEA",
									merchant: latestRecord?.merchant,
									monthYear: latestRecord?.billOf,
									merchantTxnId: latestTxnId,
								});
							}}>
							Mark as paid
						</Button>
					)}
					{cardActions(bill, {
						editable: true,
						syncing: loadingNea,
						onSync: async (e) => {
							e.stopPropagation();
							toast.add({
								title: "Syncing NEA",
								description: "Checking for new meter bills…",
								type: "info",
							});
							const res = await fetchNeaData(true);
							if (res?.success) {
								toast.add({
									title: "NEA synced",
									description: "Meter and billing details are up to date.",
									type: "success",
								});
							} else {
								toast.add({
									title: "Sync failed",
									description: res?.error || "Could not fetch NEA meter data.",
									type: "error",
								});
							}
						},
					})}
				</div>
			</>,
		);
	};

	// ── WorldLink Card ──
	const renderWorldlinkCard = (bill: Bill) => {
		const creds = bill.credentials as any;
		const data = worldlinkDataList?.find(
			(d: any) => d.username === creds.username,
		);
		const subscription = data?.subscription;
		const remainingDays =
			(
				subscription?.remaining_days !== undefined &&
				subscription?.remaining_days !== null
			) ?
				Number(subscription.remaining_days)
			:	null;

		const allTx = [
			...(data?.transactions?.account_payment || []),
			...(data?.transactions?.online_payment || []),
			...(Array.isArray(data?.transactions) ? data.transactions : []),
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
				latestTx?.bill_number ? String(latestTx.bill_number) : undefined,
			invoiceNo: latestTx?.invoice_no ? String(latestTx.invoice_no) : undefined,
			amount: Number(latestTx?.credit || latestTx?.amount || bill.amount || 0),
			paidDate: latestTx?.date ? latestTx.date.split("T")[0] : undefined,
			periodOrMonth: latestTx?.particular,
			username: creds?.username,
			provider: "WorldLink",
		});

		const isSyncing = Boolean(loadingWorldlink && !data);
		const isLatestRecordedPaid = Boolean(dbTx && dbTx.status === "paid");
		const isPending =
			!isLatestRecordedPaid ||
			(dbTx ? dbTx.status === "pending" : false) ||
			(remainingDays !== null ? remainingDays <= 10 : false);
		const amount =
			dbTx ?
				dbTx.amount
			:	Number(latestTx?.credit || latestTx?.amount || bill.amount || 0);
		const isExpired = remainingDays !== null && remainingDays < 0;

		const planName = (subscription?.pay_plan_name || "").toLowerCase();
		let cycle = "Monthly";
		if (/year|annual|12\s*month|12m/i.test(planName)) cycle = "Yearly";
		else if (/semi.?ann|6\s*month|6m/i.test(planName)) cycle = "Semi-annual";
		else if (/quarter|3\s*month|3m/i.test(planName)) cycle = "Quarterly";

		const lastPaidDate =
			latestTx?.date ||
			latestTx?.transaction_date ||
			subscription?.last_online_payment_date;
		const hasLastPaid = Boolean(lastPaidDate || latestTx);
		const lastPaidLabel =
			lastPaidDate ? formatAppDate(lastPaidDate, dateSystem) : "Recent";

		const expiryText = formatExpiry(remainingDays);

		return cardShell(
			bill,
			<>
				{cardHeading(
					<Image
						src="/logos/worldlink.png"
						alt="WorldLink"
						width={36}
						height={36}
						className="object-contain"
					/>,
					"WorldLink Internet",
					creds.username,
					isSyncing ? null
					: isPending && isExpired ?
						<Badge variant="destructive">Expired</Badge>
					: isPending ?
						<Badge variant="warning">Due soon</Badge>
					:	<Badge variant="primary">Active</Badge>,
				)}

				{isSyncing ?
					<div className="space-y-2" aria-label="Syncing subscription">
						<div className="h-3 w-20 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
						<div className="h-7 w-32 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
						<p className="flex items-center gap-1.5 text-xs text-zinc-500">
							<Loader2 className="size-3.5 animate-spin" /> Syncing subscription…
						</p>
					</div>
				:	amountBlock(
						isPending ? "Amount due" : "Last payment",
						amount,
						expiryText && (
							<p
								className={cn(
									"mt-1 text-[13px]",
									isExpired ? "text-rose-600 dark:text-rose-400"
									: remainingDays !== null && remainingDays <= 10 ?
										"text-amber-600 dark:text-amber-400"
									:	"text-zinc-500 dark:text-zinc-400",
								)}>
								{expiryText}
							</p>
						),
					)
				}

				<dl className="space-y-2 text-[13px]">
					<BillFact label="Plan">
						{subscription?.pay_plan_name || "Fiber plan"}
					</BillFact>
					<BillFact label="Billing cycle">{cycle}</BillFact>
					<BillFact label="Expiry date">
						{subscription?.expiry_date || "-"}
					</BillFact>
					{hasLastPaid && <BillFact label="Last paid">{lastPaidLabel}</BillFact>}
				</dl>

				<div className="flex items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
					{isPending && !isSyncing && (
						<Button
							variant="outline"
							size="sm"
							onClick={(e) => {
								e.stopPropagation();
								const wlDateRaw =
									latestTx?.date ||
									latestTx?.transaction_date ||
									subscription?.last_online_payment_date;
								let wlDateIso: string | undefined;
								if (wlDateRaw) {
									try {
										const parsed = new Date(wlDateRaw);
										if (!isNaN(parsed.getTime())) {
											wlDateIso = parsed.toISOString().split("T")[0];
										}
									} catch (err) {}
								}
								handleOpenMarkPaid(bill, {
									amount,
									date: wlDateIso,
									title: `WorldLink - ${latestTx?.particular || "Internet"}`,
									platform: "WorldLink",
									merchant: latestTx?.operator,
									merchantTxnId: txnId,
									monthYear: latestTx?.particular,
								});
							}}>
							Mark as paid
						</Button>
					)}
					{cardActions(bill, {
						editable: true,
						syncing: loadingWorldlink,
						onSync: async (e) => {
							e.stopPropagation();
							toast.add({
								title: "Syncing WorldLink",
								description: "Checking subscription status…",
								type: "info",
							});
							const res = await fetchWorldlinkData(true);
							if (res?.success) {
								toast.add({
									title: "WorldLink synced",
									description: "Subscription and statements are up to date.",
									type: "success",
								});
							} else {
								toast.add({
									title: "Sync failed",
									description: res?.error || "Could not fetch WorldLink data.",
									type: "error",
								});
							}
						},
					})}
				</div>
			</>,
		);
	};

	// ── Custom Card ──
	const renderCustomCard = (bill: Bill) => {
		const matchedTx = findMatchingBillTransaction(transactions, bill, {
			amount: bill.amount,
			billName: bill.name,
			provider: bill.provider,
		});
		const creds = bill.credentials as any;
		const frequency = creds?.frequency || "monthly";
		const isPaid =
			(matchedTx ? matchedTx.status === "paid" : false) ||
			bill.status === "paid";
		const displayAmount =
			matchedTx?.status === "pending" ? matchedTx.amount : bill.amount || 0;

		const lastPaidDate =
			matchedTx?.date || (bill.status === "paid" ? bill.lastPaidDate : null);
		const showLastPaid = Boolean(lastPaidDate || isPaid);
		const lastPaidLabel =
			lastPaidDate ? formatAppDate(lastPaidDate, dateSystem) : "Paid";

		return cardShell(
			bill,
			<>
				{cardHeading(
					<BillLogo
						billType={bill.type}
						logo={bill.logo || creds?.logo}
						name={bill.name}
						provider={bill.provider}
						size={36}
					/>,
					bill.name,
					bill.provider || "Recurring bill",
					isPaid ?
						<Badge variant="primary">Paid</Badge>
					:	<Badge variant="warning">Due</Badge>,
				)}

				{amountBlock(isPaid ? "Recurring amount" : "Amount due", displayAmount)}

				<dl className="space-y-2 text-[13px]">
					<BillFact label="Frequency">
						<span className="capitalize">{frequency.replace("-", " ")}</span>
					</BillFact>
					{showLastPaid && <BillFact label="Last paid">{lastPaidLabel}</BillFact>}
				</dl>

				<div className="flex items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
					{!isPaid && (
						<Button
							variant="outline"
							size="sm"
							onClick={(e) => {
								e.stopPropagation();
								handleOpenMarkPaid(bill, {
									amount: displayAmount,
									title: `Payment for ${bill.name}`,
									platform: bill.provider,
								});
							}}>
							Mark as paid
						</Button>
					)}
					{cardActions(bill, {})}
				</div>
			</>,
		);
	};

	return (
		<PageLayout className="space-y-6 max-w-full">
			<PageHeader
				title="Bills"
				description="Utility bills and subscriptions, what's due and what's paid."
				actions={
					<Button onClick={() => setIsAddBillOpen(true)}>
						<Plus /> Add bill
					</Button>
				}
			/>

			{/* ── Overview ── */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
				<Card size="sm" className="gap-1">
					<p className="text-[13px] text-zinc-500 dark:text-zinc-400">Total due</p>
					<p
						className={cn(
							"text-2xl font-semibold tracking-tight tabular-nums",
							totalDue > 0 ?
								"text-rose-600 dark:text-rose-400"
							:	"text-zinc-900 dark:text-white",
						)}>
						{maskCurrency(totalDue, isAmountHidden)}
					</p>
					<p className="text-xs text-zinc-500 dark:text-zinc-400">
						{pendingBillsCount > 0 ?
							`${pendingBillsCount} bill${pendingBillsCount > 1 ? "s" : ""} to pay`
						:	"All bills paid"}
					</p>
				</Card>

				<Card size="sm" className="gap-1">
					<p className="text-[13px] text-zinc-500 dark:text-zinc-400">Bills</p>
					<p className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
						{bills.length}
					</p>
					<p className="text-xs text-zinc-500 dark:text-zinc-400">
						{paidBillsCount} paid · {pendingBillsCount} due
					</p>
				</Card>

				<Card size="sm" className="gap-1">
					<p className="text-[13px] text-zinc-500 dark:text-zinc-400">Monthly cost</p>
					<p className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
						{maskCurrency(totalProjected, isAmountHidden)}
					</p>
					<p className="text-xs text-zinc-500 dark:text-zinc-400">
						Estimated per month
					</p>
				</Card>
			</div>

			{/* ── Bills ── */}
			{bills.length > 0 ?
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
					{bills.map((bill) => {
						if (bill.type === "nea") return renderNeaCard(bill);
						if (bill.type === "worldlink") return renderWorldlinkCard(bill);
						return renderCustomCard(bill);
					})}
				</div>
			:	<Card className="p-0">
					<EmptyState
						icon={Receipt}
						title="No bills yet"
						description="Add NEA electricity, WorldLink internet or any recurring bill to see what's due."
						action={
							<Button variant="outline" onClick={() => setIsAddBillOpen(true)}>
								<Plus /> Add bill
							</Button>
						}
					/>
				</Card>
			}

			{/* ── Add Bill Modal ── */}
			<Dialog open={isAddBillOpen} onOpenChange={setIsAddBillOpen}>
				<DialogContent className="sm:max-w-[460px]">
					<DialogHeader>
						<DialogTitle>
							{addBillStep === "select" && "Add a bill"}
							{addBillStep === "nea" && "Add NEA electricity"}
							{addBillStep === "worldlink" && "Add WorldLink internet"}
							{addBillStep === "custom" && "Add a custom bill"}
						</DialogTitle>
					</DialogHeader>

					<div className="py-2">
						{addBillStep === "select" && (
							<div className="grid grid-cols-1 gap-2.5">
								<button
									onClick={() => setAddBillStep("nea")}
									type="button"
									className="flex items-center gap-3 rounded-lg border border-zinc-200 p-3 text-left transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50">
									<div className="w-8 h-8 flex items-center justify-center shrink-0">
										<Image
											src="/logos/nea.png"
											alt="NEA"
											width={32}
											height={32}
											className="object-contain"
										/>
									</div>
									<div>
										<h4 className="text-sm font-medium text-zinc-900 dark:text-white">
											Nepal Electricity Authority
										</h4>
										<p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
											Syncs due amount and payment history
										</p>
									</div>
								</button>

								<button
									onClick={() => setAddBillStep("worldlink")}
									type="button"
									className="flex items-center gap-3 rounded-lg border border-zinc-200 p-3 text-left transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50">
									<div className="w-8 h-8 flex items-center justify-center shrink-0">
										<Image
											src="/logos/worldlink.png"
											alt="WorldLink"
											width={32}
											height={32}
											className="object-contain"
										/>
									</div>
									<div>
										<h4 className="text-sm font-medium text-zinc-900 dark:text-white">
											WorldLink internet
										</h4>
										<p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
											Syncs plan, expiry date and payments
										</p>
									</div>
								</button>

								<button
									onClick={() => setAddBillStep("custom")}
									type="button"
									className="flex items-center gap-3 rounded-lg border border-zinc-200 p-3 text-left transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50">
									<div className="w-8 h-8 flex items-center justify-center shrink-0 text-zinc-400">
										<Receipt className="w-5 h-5" />
									</div>
									<div>
										<h4 className="text-sm font-medium text-zinc-900 dark:text-white">
											Custom bill
										</h4>
										<p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
											Rent, water, Netflix, gym, insurance…
										</p>
									</div>
								</button>
							</div>
						)}

						{addBillStep !== "select" && (
							<form
								onSubmit={(e) => {
									e.preventDefault();
									handleSaveBill();
								}}
								className="space-y-4">
								{addBillStep === "nea" && (
									<>
										<div className="space-y-1.5">
											<Label>
												NEA counter
											</Label>
											<Select
												value={neaLocation}
												onValueChange={(v: any) => {
													setNeaLocation(v);
													if (addErrors.neaLocation)
														setAddErrors((prev) => ({
															...prev,
															neaLocation: "",
														}));
												}}>
												<SelectTrigger
													className={cn(
														"w-full",
														addErrors.neaLocation &&
															"border-rose-500 focus-visible:ring-rose-500/20",
													)}>
													<SelectValue placeholder="Select counter">
														{neaLocation ?
															getNeaLocationLabel(neaLocation)
														:	"Select counter"}
													</SelectValue>
												</SelectTrigger>
												<SelectContent className="max-h-[230px]">
													{NEA_LOCATIONS.map((loc) => (
														<SelectItem
															key={loc.value}
															value={loc.value}>
															{loc.label}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											{addErrors.neaLocation && (
												<p className="text-xs text-rose-600 dark:text-rose-400">
													{addErrors.neaLocation}
												</p>
											)}
										</div>
										<div className="space-y-1.5">
											<Label>
												SC number
											</Label>
											<Input
												className={cn(
													addErrors.neaScNo &&
														"border-rose-500 focus-visible:ring-rose-500/20",
												)}
												value={neaScNo}
												onChange={(e) => {
													setNeaScNo(e.target.value);
													if (addErrors.neaScNo)
														setAddErrors((prev) => ({ ...prev, neaScNo: "" }));
												}}
												placeholder="e.g. 040.01.001"
											/>
											{addErrors.neaScNo && (
												<p className="text-xs text-rose-600 dark:text-rose-400">
													{addErrors.neaScNo}
												</p>
											)}
										</div>
										<div className="space-y-1.5">
											<Label>
												Consumer ID
											</Label>
											<Input
												className={cn(
													addErrors.neaConsumerId &&
														"border-rose-500 focus-visible:ring-rose-500/20",
												)}
												value={neaConsumerId}
												onChange={(e) => {
													setNeaConsumerId(e.target.value);
													if (addErrors.neaConsumerId)
														setAddErrors((prev) => ({
															...prev,
															neaConsumerId: "",
														}));
												}}
												placeholder="e.g. 12345"
											/>
											{addErrors.neaConsumerId && (
												<p className="text-xs text-rose-600 dark:text-rose-400">
													{addErrors.neaConsumerId}
												</p>
											)}
										</div>
									</>
								)}

								{addBillStep === "worldlink" && (
									<>
										<div className="space-y-1.5">
											<Label>
												WorldLink username
											</Label>
											<Input
												className={cn(
													addErrors.worldlinkUsername &&
														"border-rose-500 focus-visible:ring-rose-500/20",
												)}
												value={worldlinkUsername}
												onChange={(e) => {
													setWorldlinkUsername(e.target.value);
													if (addErrors.worldlinkUsername)
														setAddErrors((prev) => ({
															...prev,
															worldlinkUsername: "",
														}));
												}}
												placeholder="john_doe"
											/>
											{addErrors.worldlinkUsername && (
												<p className="text-xs text-rose-600 dark:text-rose-400">
													{addErrors.worldlinkUsername}
												</p>
											)}
										</div>
										<div className="space-y-1.5">
											<Label>
												WorldLink password
											</Label>
											<Input
												type="password"
												className={cn(
													addErrors.worldlinkPassword &&
														"border-rose-500 focus-visible:ring-rose-500/20",
												)}
												value={worldlinkPassword}
												onChange={(e) => {
													setWorldlinkPassword(e.target.value);
													if (addErrors.worldlinkPassword)
														setAddErrors((prev) => ({
															...prev,
															worldlinkPassword: "",
														}));
												}}
												placeholder="••••••••"
											/>
											{addErrors.worldlinkPassword && (
												<p className="text-xs text-rose-600 dark:text-rose-400">
													{addErrors.worldlinkPassword}
												</p>
											)}
										</div>
									</>
								)}

								{addBillStep === "custom" && (
									<>
										<div className="space-y-1.5">
											<Label>
												Bill name
											</Label>
											<Input
												className={cn(
													addErrors.name &&
														"border-rose-500 focus-visible:ring-rose-500/20",
												)}
												value={name}
												onChange={(e) => {
													setName(e.target.value);
													if (addErrors.name)
														setAddErrors((prev) => ({ ...prev, name: "" }));
												}}
												placeholder="Netflix, Water, Rent, etc."
											/>
											{addErrors.name && (
												<p className="text-xs text-rose-600 dark:text-rose-400">
													{addErrors.name}
												</p>
											)}
										</div>
										<div className="space-y-1.5">
											<Label>
												Provider (optional)
											</Label>
											<Input
																								value={provider}
												onChange={(e) => setProvider(e.target.value)}
												placeholder="Service provider"
											/>
										</div>
										<div className="space-y-1.5">
											<Label>
												Expected amount (Rs)
											</Label>
											<Input
												type="number"
												className={cn(
													addErrors.amount &&
														"border-rose-500 focus-visible:ring-rose-500/20",
												)}
												value={amount}
												onChange={(e) => {
													setAmount(e.target.value);
													if (addErrors.amount)
														setAddErrors((prev) => ({ ...prev, amount: "" }));
												}}
												placeholder="Rs."
											/>
											{addErrors.amount && (
												<p className="text-xs text-rose-600 dark:text-rose-400">
													{addErrors.amount}
												</p>
											)}
										</div>
										<div className="space-y-1.5">
											<Label>Frequency</Label>
											<Select
												value={customFrequency}
												onValueChange={(v: any) => setCustomFrequency(v)}>
												<SelectTrigger className="w-full">
													<SelectValue placeholder="Select frequency" />
												</SelectTrigger>
												<SelectContent>
													<SelectItem
														value="monthly">
														Monthly
													</SelectItem>
													<SelectItem
														value="quarterly">
														Quarterly
													</SelectItem>
													<SelectItem
														value="semi-annually">
														Semi-annually
													</SelectItem>
													<SelectItem
														value="yearly">
														Yearly
													</SelectItem>
												</SelectContent>
											</Select>
										</div>

										<BillLogoPicker
											value={customLogo}
											onChange={setCustomLogo}
											billName={name}
										/>
									</>
								)}

								<div className="flex justify-end gap-2 pt-2">
									<Button
										type="button"
										variant="outline"
										onClick={() => setAddBillStep("select")}>
										Back
									</Button>
									<Button
										type="submit"
										variant="primary"
										disabled={adding}>
										{adding ?
											<Loader2 className="animate-spin size-4" />
										:	"Save bill"}
									</Button>
								</div>
							</form>
						)}
					</div>
				</DialogContent>
			</Dialog>

			{/* ── Edit Config Modal ── */}
			<Dialog
				open={!!editBill}
				onOpenChange={(open) => !open && setEditBill(null)}>
				<DialogContent className="sm:max-w-[420px]">
					<DialogHeader>
						<DialogTitle>
							Edit bill
						</DialogTitle>
					</DialogHeader>
					{editBill && (
						<form
							onSubmit={(e) => {
								e.preventDefault();
								handleSaveEditConfig();
							}}
							className="py-2 space-y-3.5">
							{editBill.type === "nea" && (
								<>
									<div className="space-y-1.5">
										<Label>
											NEA counter
										</Label>
										<Select
											value={editNeaLocation}
											onValueChange={(v: any) => {
												setEditNeaLocation(v);
												if (editErrors.editNeaLocation)
													setEditErrors((prev) => ({
														...prev,
														editNeaLocation: "",
													}));
											}}>
											<SelectTrigger
												className={cn(
													"w-full",
													editErrors.editNeaLocation &&
														"border-rose-500 focus-visible:ring-rose-500/20",
												)}>
												<SelectValue placeholder="Select counter">
													{editNeaLocation ?
														getNeaLocationLabel(editNeaLocation)
													:	"Select counter"}
												</SelectValue>
											</SelectTrigger>
											<SelectContent className="max-h-[230px]">
												{NEA_LOCATIONS.map((loc) => (
													<SelectItem
														key={loc.value}
														value={loc.value}>
														{loc.label}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										{editErrors.editNeaLocation && (
											<p className="text-xs text-rose-600 dark:text-rose-400">
												{editErrors.editNeaLocation}
											</p>
										)}
									</div>
									<div className="space-y-1.5">
										<Label>
											SC number
										</Label>
										<Input
											className={cn(
												editErrors.editNeaScNo &&
													"border-rose-500 focus-visible:ring-rose-500/20",
											)}
											value={editNeaScNo}
											onChange={(e) => {
												setEditNeaScNo(e.target.value);
												if (editErrors.editNeaScNo)
													setEditErrors((prev) => ({
														...prev,
														editNeaScNo: "",
													}));
											}}
										/>
										{editErrors.editNeaScNo && (
											<p className="text-xs text-rose-600 dark:text-rose-400">
												{editErrors.editNeaScNo}
											</p>
										)}
									</div>
									<div className="space-y-1.5">
										<Label>
											Consumer ID
										</Label>
										<Input
											className={cn(
												editErrors.editNeaConsumerId &&
													"border-rose-500 focus-visible:ring-rose-500/20",
											)}
											value={editNeaConsumerId}
											onChange={(e) => {
												setEditNeaConsumerId(e.target.value);
												if (editErrors.editNeaConsumerId)
													setEditErrors((prev) => ({
														...prev,
														editNeaConsumerId: "",
													}));
											}}
										/>
										{editErrors.editNeaConsumerId && (
											<p className="text-xs text-rose-600 dark:text-rose-400">
												{editErrors.editNeaConsumerId}
											</p>
										)}
									</div>
								</>
							)}
							{editBill.type === "worldlink" && (
								<>
									<div className="space-y-1.5">
										<Label>
											Username
										</Label>
										<Input
											className={cn(
												editErrors.editWlUsername &&
													"border-rose-500 focus-visible:ring-rose-500/20",
											)}
											value={editWlUsername}
											onChange={(e) => {
												setEditWlUsername(e.target.value);
												if (editErrors.editWlUsername)
													setEditErrors((prev) => ({
														...prev,
														editWlUsername: "",
													}));
											}}
										/>
										{editErrors.editWlUsername && (
											<p className="text-xs text-rose-600 dark:text-rose-400">
												{editErrors.editWlUsername}
											</p>
										)}
									</div>
									<div className="space-y-1.5">
										<Label>
											Password
										</Label>
										<Input
											type="password"
											className={cn(
												editErrors.editWlPassword &&
													"border-rose-500 focus-visible:ring-rose-500/20",
											)}
											value={editWlPassword}
											onChange={(e) => {
												setEditWlPassword(e.target.value);
												if (editErrors.editWlPassword)
													setEditErrors((prev) => ({
														...prev,
														editWlPassword: "",
													}));
											}}
										/>
										{editErrors.editWlPassword && (
											<p className="text-xs text-rose-600 dark:text-rose-400">
												{editErrors.editWlPassword}
											</p>
										)}
									</div>
								</>
							)}
							{editBill.type === "custom" && (
								<>
									<div className="space-y-1.5">
										<Label>
											Bill name
										</Label>
										<Input
											className={cn(
												editErrors.editCustomName &&
													"border-rose-500 focus-visible:ring-rose-500/20",
											)}
											value={editCustomName}
											onChange={(e) => {
												setEditCustomName(e.target.value);
												if (editErrors.editCustomName)
													setEditErrors((prev) => ({
														...prev,
														editCustomName: "",
													}));
											}}
											placeholder="e.g. Netflix, Water, Rent"
										/>
										{editErrors.editCustomName && (
											<p className="text-xs text-rose-600 dark:text-rose-400">
												{editErrors.editCustomName}
											</p>
										)}
									</div>
									<div className="space-y-1.5">
										<Label>
											Provider (optional)
										</Label>
										<Input
																						value={editCustomProvider}
											onChange={(e) => setEditCustomProvider(e.target.value)}
											placeholder="Service provider"
										/>
									</div>
									<div className="space-y-1.5">
										<Label>
											Amount (Rs)
										</Label>
										<Input
											type="number"
											className={cn(
												editErrors.editCustomAmount &&
													"border-rose-500 focus-visible:ring-rose-500/20",
											)}
											value={editCustomAmount}
											onChange={(e) => {
												setEditCustomAmount(e.target.value);
												if (editErrors.editCustomAmount)
													setEditErrors((prev) => ({
														...prev,
														editCustomAmount: "",
													}));
											}}
											placeholder="Rs."
										/>
										{editErrors.editCustomAmount && (
											<p className="text-xs text-rose-600 dark:text-rose-400">
												{editErrors.editCustomAmount}
											</p>
										)}
									</div>
									<div className="space-y-1.5">
										<Label>Frequency</Label>
										<Select
											value={editCustomFrequency}
											onValueChange={(v: any) => setEditCustomFrequency(v)}>
											<SelectTrigger className="w-full">
												<SelectValue placeholder="Select frequency" />
											</SelectTrigger>
											<SelectContent>
												<SelectItem
													value="monthly">
													Monthly
												</SelectItem>
												<SelectItem
													value="quarterly">
													Quarterly
												</SelectItem>
												<SelectItem
													value="semi-annually">
													Semi-annually
												</SelectItem>
												<SelectItem
													value="yearly">
													Yearly
												</SelectItem>
											</SelectContent>
										</Select>
									</div>
									<BillLogoPicker
										value={editCustomLogo}
										onChange={setEditCustomLogo}
										billName={editCustomName}
									/>
								</>
							)}
							<div className="flex justify-end gap-2 pt-2">
								<Button
									type="button"
									variant="outline"
									onClick={() => setEditBill(null)}>
									Cancel
								</Button>
								<Button
									type="submit"
									variant="primary"
									disabled={editSaving}>
									{editSaving ?
										<Loader2 className="animate-spin size-4" />
									: editBill.type === "custom" ?
										"Save changes"
									:	"Save and sync"}
								</Button>
							</div>
						</form>
					)}
				</DialogContent>
			</Dialog>

			{/* ── Confirm Delete Modal ── */}
			<ConfirmDeleteModal
				isOpen={!!pendingDeleteBill}
				onClose={() => setPendingDeleteBill(null)}
				onConfirm={handleConfirmDelete}
				title="Delete bill?"
				description={`Are you sure you want to delete "${pendingDeleteBill?.name}"? You can re-add it at any time.`}
				isLoading={isDeleting}
				showRevertBalanceCheckbox={false}
			/>

			{/* ── Mark Bill as Paid Modal with Pre-fill ── */}
			<MarkBillPaidModal
				isOpen={isMarkPaidOpen}
				onClose={() => {
					setIsMarkPaidOpen(false);
					setMarkPaidBill(null);
					setMarkPaidPrefill(null);
				}}
				bill={markPaidBill}
				prefill={markPaidPrefill}
			/>
		</PageLayout>
	);
}
