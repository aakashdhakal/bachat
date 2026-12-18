"use client";

import React, { useState, useMemo } from "react";
import { useBudget } from "@/lib/context/BudgetContext";
import { PageLayout } from "@/components/PageLayout";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/ui/section-header";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
	DialogFooter,
} from "@/components/ui/dialog";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { AddTransactionModal } from "@/components/AddTransactionModal";
import { AddAccountModal } from "@/components/AddAccountModal";
import { AppDatePicker } from "@/components/AppDatePicker";
import { formatNepalCurrency } from "@/lib/utils";
import { formatAppDate } from "@/lib/utils/nepaliDate";
import { LoanRecord, LoanDirection } from "@/lib/types/budget";
import {
	Plus,
	Handshake,
	Search,
	Check,
	CheckCircle2,
	Trash2,
	Pencil,
	ArrowUpRight,
	ArrowDownLeft,
	Loader2,
	Download,
	AlertTriangle,
	X,
	Paperclip,
} from "lucide-react";

const EMPTY_FORM = {
	direction: "lent" as LoanDirection,
	person_name: "",
	amount: "",
	description: "",
	due_date: "",
	account_id: "",
	recordTransaction: true,
	updateAccountBalance: true,
};

export default function LedgerPage() {
	const {
		loans,
		addLoan,
		updateLoan,
		deleteLoan,
		settleLoan,
		accounts,
		currency,
		dateSystem,
		isAmountHidden,
	} = useBudget();

	// Layout modals
	const [isAddTransactionOpen, setIsAddTransactionOpen] = useState(false);
	const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);

	// Filters state
	const [searchTerm, setSearchTerm] = useState("");
	const [directionFilter, setDirectionFilter] = useState<string>("all");
	const [statusFilter, setStatusFilter] = useState<string>("all");
	const [accountFilter, setAccountFilter] = useState<string>("all");

	// Modal states
	const [showAddModal, setShowAddModal] = useState(false);
	const [editingLoan, setEditingLoan] = useState<LoanRecord | null>(null);
	const [viewingLoan, setViewingLoan] = useState<LoanRecord | null>(null);
	const [settlingLoan, setSettlingLoan] = useState<LoanRecord | null>(null);
	const [pendingDeleteLoan, setPendingDeleteLoan] = useState<LoanRecord | null>(
		null,
	);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isDeleting, setIsDeleting] = useState(false);

	// Settle modal form state
	const [settleAmount, setSettleAmount] = useState("");
	const [settleAccountId, setSettleAccountId] = useState("");
	const [settleRecordTx, setSettleRecordTx] = useState(true);
	const [settleUpdateBalance, setSettleUpdateBalance] = useState(true);

	// Add / Edit form state
	const [form, setForm] = useState({ ...EMPTY_FORM });
	const [documentFile, setDocumentFile] = useState<File | null>(null);

	// Filtering & Sorting
	const filteredLoans = useMemo(() => {
		return loans
			.filter((loan) => {
				const matchesSearch =
					loan.person_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
					(loan.description &&
						loan.description.toLowerCase().includes(searchTerm.toLowerCase()));

				const matchesDirection =
					directionFilter === "all" || loan.direction === directionFilter;

				const isOverdue = Boolean(
					!loan.is_settled &&
					loan.due_date &&
					new Date(loan.due_date) < new Date(),
				);

				let matchesStatus = true;
				if (statusFilter === "active") matchesStatus = !loan.is_settled;
				else if (statusFilter === "settled") matchesStatus = loan.is_settled;
				else if (statusFilter === "overdue") matchesStatus = isOverdue;

				const matchesAccount =
					accountFilter === "all" || loan.account_id === accountFilter;

				return (
					matchesSearch && matchesDirection && matchesStatus && matchesAccount
				);
			})
			.sort(
				(a, b) =>
					new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
			);
	}, [loans, searchTerm, directionFilter, statusFilter, accountFilter]);

	// Split into active and settled lists
	const activeLoans = useMemo(
		() => filteredLoans.filter((l) => !l.is_settled),
		[filteredLoans],
	);
	const settledLoans = useMemo(
		() => filteredLoans.filter((l) => l.is_settled),
		[filteredLoans],
	);

	// Overall Financial Statistics
	const stats = useMemo(() => {
		const active = loans.filter((l) => !l.is_settled);
		const totalLent = active
			.filter((l) => l.direction === "lent")
			.reduce((sum, l) => sum + l.balance, 0);
		const totalBorrowed = active
			.filter((l) => l.direction === "borrowed")
			.reduce((sum, l) => sum + l.balance, 0);
		const settledCount = loans.filter((l) => l.is_settled).length;
		const activeCount = active.length;
		const overdueCount = active.filter(
			(l) => l.due_date && new Date(l.due_date) < new Date(),
		).length;

		return {
			totalLent,
			totalBorrowed,
			net: totalLent - totalBorrowed,
			settledCount,
			activeCount,
			overdueCount,
		};
	}, [loans]);

	const hasActiveFilters = Boolean(
		searchTerm ||
		directionFilter !== "all" ||
		statusFilter !== "all" ||
		accountFilter !== "all",
	);

	const handleResetFilters = () => {
		setSearchTerm("");
		setDirectionFilter("all");
		setStatusFilter("all");
		setAccountFilter("all");
	};

	const openAdd = () => {
		setForm({
			...EMPTY_FORM,
			account_id: accounts[0]?.id || "",
			recordTransaction: true,
			updateAccountBalance: true,
		});
		setDocumentFile(null);
		setEditingLoan(null);
		setShowAddModal(true);
	};

	const openEdit = (loan: LoanRecord) => {
		setForm({
			direction: loan.direction,
			person_name: loan.person_name,
			amount: String(loan.amount),
			description: loan.description || "",
			due_date: loan.due_date || "",
			account_id: loan.account_id || "",
			recordTransaction: false,
			updateAccountBalance: false,
		});
		setDocumentFile(null);
		setEditingLoan(loan);
		setViewingLoan(null);
		setShowAddModal(true);
	};

	const openSettle = (loan: LoanRecord) => {
		setSettlingLoan(loan);
		setSettleAmount(String(loan.balance));
		setSettleAccountId(loan.account_id || accounts[0]?.id || "");
		setSettleRecordTx(true);
		setSettleUpdateBalance(true);
		setViewingLoan(null);
	};

	const openView = (loan: LoanRecord) => {
		setViewingLoan(loan);
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!form.person_name.trim() || !form.amount || Number(form.amount) <= 0) {
			toast.add({
				title: "Check the form",
				description: "Please provide the contact name and a valid amount.",
				type: "error",
			});
			return;
		}

		const numAmount = Number(form.amount);
		setIsSubmitting(true);
		try {
			let document_url = editingLoan?.document_url;

			if (documentFile) {
				try {
					const formData = new FormData();
					formData.append("file", documentFile);
					const uploadRes = await fetch("/api/v1/upload", {
						method: "POST",
						body: formData,
					});
					if (uploadRes.ok) {
						const uploadData = await uploadRes.json();
						if (uploadData.success && uploadData.url) {
							document_url = uploadData.url;
						}
					}
				} catch (uploadErr) {
					console.warn("Document upload skipped or failed:", uploadErr);
				}
			}

			if (editingLoan) {
				await updateLoan(editingLoan.id, {
					direction: form.direction,
					person_name: form.person_name.trim(),
					amount: numAmount,
					description: form.description.trim() || undefined,
					due_date: form.due_date || undefined,
					account_id: form.account_id || undefined,
					document_url,
				});
				toast.add({
					title: "Record updated",
					description: `Updated loan record for ${form.person_name.trim()}.`,
					type: "success",
				});
			} else {
				await addLoan(
					{
						direction: form.direction,
						person_name: form.person_name.trim(),
						amount: numAmount,
						balance: numAmount,
						description: form.description.trim() || undefined,
						due_date: form.due_date || undefined,
						account_id: form.account_id || undefined,
						document_url,
						is_settled: false,
					},
					{
						recordTransaction: Boolean(
							form.account_id && form.recordTransaction,
						),
						updateAccountBalance: Boolean(
							form.account_id && form.updateAccountBalance,
						),
					},
				);

				toast.add({
					title:
						form.direction === "lent" ? "Loan recorded" : "Borrowing recorded",
					description: `${formatNepalCurrency(numAmount)} recorded with ${form.person_name.trim()}.`,
					type: "success",
				});
			}
			setShowAddModal(false);
		} catch (err: any) {
			toast.add({
				title: "Couldn't save",
				description: err?.message || "Could not save record.",
				type: "error",
			});
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleSettle = async () => {
		if (!settlingLoan) return;
		const amount = Number(settleAmount);
		if (!amount || amount <= 0 || amount > settlingLoan.balance) {
			toast.add({
				title: "Invalid amount",
				description: `Please enter an amount between 1 and ${formatNepalCurrency(settlingLoan.balance)}.`,
				type: "error",
			});
			return;
		}

		setIsSubmitting(true);
		try {
			await settleLoan(settlingLoan.id, amount, settleAccountId || undefined, {
				recordTransaction: Boolean(settleAccountId && settleRecordTx),
				updateAccountBalance: Boolean(settleAccountId && settleUpdateBalance),
			});

			toast.add({
				title:
					amount >= settlingLoan.balance ?
						"Loan settled"
					:	"Payment recorded",
				description: `Recorded payment of ${formatNepalCurrency(amount)} for ${settlingLoan.person_name}.`,
				type: "success",
			});
			setSettlingLoan(null);
		} catch (err: any) {
			toast.add({
				title: "Couldn't record payment",
				description: err?.message || "Could not process settlement.",
				type: "error",
			});
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleDelete = async (revertBalance: boolean = true) => {
		if (!pendingDeleteLoan) return;
		setIsDeleting(true);
		try {
			await deleteLoan(pendingDeleteLoan.id, revertBalance);
			toast.add({
				title: "Record deleted",
				description: `Deleted record for ${pendingDeleteLoan.person_name}.`,
				type: "success",
			});
			setPendingDeleteLoan(null);
			setViewingLoan(null);
		} catch (err: any) {
			toast.add({
				title: "Couldn't delete",
				description: err?.message || "Could not delete record.",
				type: "error",
			});
		} finally {
			setIsDeleting(false);
		}
	};

	const handleExportCSV = () => {
		if (!loans || loans.length === 0) {
			toast.add({
				title: "Nothing to export",
				description: "There are no loan or lending records to export.",
				type: "warning",
			});
			return;
		}

		const headers = [
			"Record ID",
			"Direction",
			"Contact Person",
			"Original Amount",
			"Remaining Balance",
			"Status",
			"Due Date",
			"Settled Date",
			"Description",
			"Document URL",
			"Date Created",
		];

		const rows = loans.map((l, idx) => [
			`LOAN-${100 + idx}`,
			l.direction === "lent" ? "Lent Out (Receivable)" : "Borrowed (Payable)",
			`"${l.person_name}"`,
			l.amount,
			l.balance,
			l.is_settled ? "Settled" : "Active",
			l.due_date || "-",
			l.settled_date || "-",
			`"${l.description || ""}"`,
			`"${l.document_url || ""}"`,
			l.created_at ? l.created_at.split("T")[0] : "-",
		]);

		const csvContent =
			"data:text/csv;charset=utf-8," +
			[headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
		const encodedUri = encodeURI(csvContent);
		const link = document.createElement("a");
		link.setAttribute("href", encodedUri);
		link.setAttribute(
			"download",
			`Bachat_Lend_Borrow_${new Date().toISOString().split("T")[0]}.csv`,
		);
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);

		toast.add({
			title: "Exported",
			description: `Exported ${loans.length} records to CSV.`,
			type: "success",
		});
	};

	const money = (value: number) =>
		isAmountHidden ? "Rs. XXXXX" : formatNepalCurrency(value);
	const currencySymbol =
		currency === "EUR" ? "€"
		: currency === "GBP" ? "£"
		: "Rs";

	const renderLoanRow = (loan: LoanRecord) => {
		const settled = loan.is_settled;
		const isLent = loan.direction === "lent";
		const isOverdue = Boolean(
			!settled && loan.due_date && new Date(loan.due_date) < new Date(),
		);
		const linkedAcc = accounts.find((a) => a.id === loan.account_id);
		const paidPercentage =
			loan.amount > 0 ?
				Math.round(((loan.amount - loan.balance) / loan.amount) * 100)
			:	0;

		const meta = [
			isLent ? "You lent" : "You borrowed",
			linkedAcc?.name,
			settled ?
				`Settled ${formatAppDate(loan.settled_date || loan.created_at, dateSystem)}`
			: loan.due_date ? `Due ${formatAppDate(loan.due_date, dateSystem)}`
			: "No due date",
		].filter(Boolean);

		return (
			<li
				key={loan.id}
				onClick={() => openView(loan)}
				className={`group flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50 ${
					settled ? "text-zinc-500 dark:text-zinc-400" : ""
				}`}>
				{isLent ?
					<ArrowUpRight
						className={`h-4 w-4 shrink-0 ${settled ? "text-zinc-400" : "text-emerald-600 dark:text-emerald-400"}`}
						aria-hidden
					/>
				:	<ArrowDownLeft
						className={`h-4 w-4 shrink-0 ${settled ? "text-zinc-400" : "text-rose-600 dark:text-rose-400"}`}
						aria-hidden
					/>
				}

				<div className="min-w-0 flex-1">
					<p
						className={`truncate text-sm font-medium ${settled ? "text-zinc-600 dark:text-zinc-400" : "text-zinc-900 dark:text-white"}`}
						title={loan.person_name}>
						{loan.person_name}
					</p>
					<p
						className={`truncate text-[13px] ${isOverdue ? "text-rose-600 dark:text-rose-400" : "text-zinc-500 dark:text-zinc-400"}`}>
						{meta.join(" · ")}
					</p>
				</div>

				<div className="hidden shrink-0 sm:block">
					{settled ?
						<Badge variant="primary">
							<CheckCircle2 aria-hidden /> Settled
						</Badge>
					: isOverdue ?
						<Badge variant="destructive">
							<AlertTriangle aria-hidden /> Overdue
						</Badge>
					:	null}
				</div>

				<div className="shrink-0 text-right">
					<p
						className={`text-sm font-medium tabular-nums ${
							settled ? "text-zinc-500 dark:text-zinc-400"
							: isLent ? "text-emerald-600 dark:text-emerald-400"
							: "text-rose-600 dark:text-rose-400"
						}`}>
						{settled ?
							money(loan.amount)
						:	`${isLent ? "+" : "−"}${money(loan.balance)}`}
					</p>
					<p className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
						{settled ?
							"Repaid in full"
						: paidPercentage > 0 ?
							`${paidPercentage}% repaid of ${money(loan.amount)}`
						:	`of ${money(loan.amount)}`}
					</p>
					{isOverdue && (
						<Badge variant="destructive" className="mt-1 sm:hidden">
							Overdue
						</Badge>
					)}
				</div>

				<div
					className="flex shrink-0 items-center gap-0.5"
					onClick={(e) => e.stopPropagation()}>
					{!settled && (
						<Button
							variant="ghost"
							size="icon-sm"
							onClick={(e) => {
								e.stopPropagation();
								openSettle(loan);
							}}
							aria-label={`Record repayment from ${loan.person_name}`}
							title="Record repayment">
							<Check />
						</Button>
					)}
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={(e) => {
							e.stopPropagation();
							openEdit(loan);
						}}
						aria-label={`Edit record for ${loan.person_name}`}
						title="Edit">
						<Pencil />
					</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={(e) => {
							e.stopPropagation();
							setPendingDeleteLoan(loan);
						}}
						className="hover:text-rose-600 dark:hover:text-rose-400"
						aria-label={`Delete record for ${loan.person_name}`}
						title="Delete">
						<Trash2 />
					</Button>
				</div>
			</li>
		);
	};

	return (
		<PageLayout
			className="space-y-6"
			onOpenAddTransaction={() => setIsAddTransactionOpen(true)}
			onOpenAddAccount={() => setIsAddAccountOpen(true)}>
			<PageHeader
				title="Lend & borrow"
				description="Money you've lent and borrowed, and what's still outstanding"
				actions={
					<>
						<Button variant="outline" onClick={handleExportCSV}>
							<Download />
							Export CSV
						</Button>
						<Button onClick={openAdd}>
							<Plus />
							Add record
						</Button>
					</>
				}
			/>

			{/* Summary: what you'll get back vs what you owe */}
			<Card className="p-0 gap-0">
				<div className="grid grid-cols-1 divide-y divide-zinc-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-zinc-800">
					<div className="p-5">
						<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
							You&apos;ll get back
						</p>
						<p
							className={`mt-1 text-2xl font-semibold tabular-nums ${
								stats.totalLent > 0 ?
									"text-emerald-600 dark:text-emerald-400"
								:	"text-zinc-900 dark:text-white"
							}`}>
							{stats.totalLent > 0 ? "+" : ""}
							{money(stats.totalLent)}
						</p>
						<p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
							{activeLoans.filter((l) => l.direction === "lent").length} open{" "}
							{activeLoans.filter((l) => l.direction === "lent").length === 1 ?
								"loan"
							:	"loans"}
						</p>
					</div>
					<div className="p-5">
						<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
							You owe
						</p>
						<p
							className={`mt-1 text-2xl font-semibold tabular-nums ${
								stats.totalBorrowed > 0 ?
									"text-rose-600 dark:text-rose-400"
								:	"text-zinc-900 dark:text-white"
							}`}>
							{stats.totalBorrowed > 0 ? "−" : ""}
							{money(stats.totalBorrowed)}
						</p>
						<p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
							{activeLoans.filter((l) => l.direction === "borrowed").length} open{" "}
							{activeLoans.filter((l) => l.direction === "borrowed").length === 1 ?
								"debt"
							:	"debts"}
						</p>
					</div>
					<div className="p-5">
						<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
							Net
						</p>
						<p
							className={`mt-1 text-2xl font-semibold tabular-nums ${
								stats.net > 0 ? "text-emerald-600 dark:text-emerald-400"
								: stats.net < 0 ? "text-rose-600 dark:text-rose-400"
								: "text-zinc-900 dark:text-white"
							}`}>
							{stats.net > 0 ? "+" : stats.net < 0 ? "−" : ""}
							{money(Math.abs(stats.net))}
						</p>
						<p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
							{stats.overdueCount > 0 ?
								<span className="text-rose-600 dark:text-rose-400">
									{stats.overdueCount} overdue
								</span>
							: stats.activeCount > 0 ?
								"Nothing overdue"
							:	"All settled"}
							{" · "}
							{stats.settledCount} settled
						</p>
					</div>
				</div>
			</Card>

			{/* Filters */}
			<div className="flex flex-col gap-2 sm:flex-row sm:items-center">
				<div className="relative min-w-0 flex-1 sm:max-w-sm">
					<Search
						className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
						aria-hidden
					/>
					<Input
						placeholder="Search name or note"
						value={searchTerm}
						onChange={(e) => setSearchTerm(e.target.value)}
						className="h-9 w-full pl-9 pr-9"
						aria-label="Search records"
					/>
					{searchTerm && (
						<button
							type="button"
							onClick={() => setSearchTerm("")}
							aria-label="Clear search"
							className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200">
							<X className="h-4 w-4" />
						</button>
					)}
				</div>

				<div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
					<Select
						value={directionFilter}
						onValueChange={(val: string | null) =>
							setDirectionFilter(val || "all")
						}>
						<SelectTrigger className="h-9 w-full sm:w-[140px]" aria-label="Type">
							<SelectValue placeholder="All types" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="all">All types</SelectItem>
							<SelectItem value="lent">Lent</SelectItem>
							<SelectItem value="borrowed">Borrowed</SelectItem>
						</SelectContent>
					</Select>

					<Select
						value={statusFilter}
						onValueChange={(val: string | null) =>
							setStatusFilter(val || "all")
						}>
						<SelectTrigger className="h-9 w-full sm:w-[140px]" aria-label="Status">
							<SelectValue placeholder="Any status" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="all">Any status</SelectItem>
							<SelectItem value="active">Open</SelectItem>
							<SelectItem value="overdue">Overdue</SelectItem>
							<SelectItem value="settled">Settled</SelectItem>
						</SelectContent>
					</Select>

					{accounts.length > 0 && (
						<Select
							value={accountFilter}
							onValueChange={(val: string | null) =>
								setAccountFilter(val || "all")
							}>
							<SelectTrigger className="h-9 w-full sm:w-[150px]" aria-label="Account">
								<SelectValue placeholder="All accounts" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">All accounts</SelectItem>
								{accounts.map((acc) => (
									<SelectItem key={acc.id} value={acc.id}>
										{acc.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}

					{hasActiveFilters && (
						<Button variant="ghost" size="sm" onClick={handleResetFilters}>
							<X />
							Clear filters
						</Button>
					)}
				</div>
			</div>

			{/* Outstanding */}
			<section className="space-y-3">
				<SectionHeader
					title="Outstanding"
					description={`${activeLoans.length} ${activeLoans.length === 1 ? "record" : "records"} not yet repaid`}
				/>
				<Card className="p-0 gap-0 overflow-hidden">
					{activeLoans.length === 0 ?
						hasActiveFilters ?
							<EmptyState
								icon={Search}
								title="No results"
								description="No open records match these filters."
								action={
									<Button variant="outline" size="sm" onClick={handleResetFilters}>
										Clear filters
									</Button>
								}
							/>
						:	<EmptyState
								icon={Handshake}
								title="Nothing outstanding"
								description="Record money you lend or borrow to keep track of who owes what."
								action={
									<Button size="sm" onClick={openAdd}>
										<Plus />
										Add record
									</Button>
								}
							/>
					:	<ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
							{activeLoans.map((loan) => renderLoanRow(loan))}
						</ul>
					}
				</Card>
			</section>

			{/* Settled (de-emphasised) */}
			{settledLoans.length > 0 && (
				<section className="space-y-3">
					<SectionHeader
						title="Settled"
						description={`${settledLoans.length} fully repaid ${settledLoans.length === 1 ? "record" : "records"}`}
					/>
					<Card className="p-0 gap-0 overflow-hidden">
						<ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
							{settledLoans.map((loan) => renderLoanRow(loan))}
						</ul>
					</Card>
				</section>
			)}

			{/* Record details */}
			{viewingLoan && (
				<Dialog
					open={Boolean(viewingLoan)}
					onOpenChange={() => setViewingLoan(null)}>
					<DialogContent className="sm:max-w-lg">
						<DialogHeader className="pr-10">
							<div className="flex flex-wrap items-center gap-2">
								<DialogTitle>{viewingLoan.person_name}</DialogTitle>
								{viewingLoan.is_settled ?
									<Badge variant="primary">Settled</Badge>
								: (
									viewingLoan.due_date &&
									new Date(viewingLoan.due_date) < new Date()
								) ?
									<Badge variant="destructive">Overdue</Badge>
								:	<Badge variant="secondary">Open</Badge>}
							</div>
							<DialogDescription>
								{viewingLoan.direction === "lent" ?
									"You lent this money"
								:	"You borrowed this money"}{" "}
								· recorded {formatAppDate(viewingLoan.created_at, dateSystem)}
							</DialogDescription>
						</DialogHeader>

						<div className="space-y-5 text-sm">
							<div className="grid grid-cols-2 gap-4 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
								<div>
									<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
										Original amount
									</p>
									<p className="mt-1 text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
										{money(viewingLoan.amount)}
									</p>
								</div>
								<div>
									<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
										{viewingLoan.direction === "lent" ?
											"Still to get back"
										:	"Still to pay"}
									</p>
									<p
										className={`mt-1 text-lg font-semibold tabular-nums ${
											viewingLoan.is_settled ? "text-zinc-500 dark:text-zinc-400"
											: viewingLoan.direction === "lent" ?
												"text-emerald-600 dark:text-emerald-400"
											:	"text-rose-600 dark:text-rose-400"
										}`}>
										{viewingLoan.is_settled ?
											"Rs. 0"
										:	`${viewingLoan.direction === "lent" ? "+" : "−"}${money(viewingLoan.balance)}`}
									</p>
								</div>
							</div>

							<dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
								<div>
									<dt className="text-xs text-zinc-500 dark:text-zinc-400">Account</dt>
									<dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
										{accounts.find((a) => a.id === viewingLoan.account_id)
											?.name || "None"}
									</dd>
								</div>
								<div>
									<dt className="text-xs text-zinc-500 dark:text-zinc-400">Due date</dt>
									<dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
										{viewingLoan.due_date ?
											formatAppDate(viewingLoan.due_date, dateSystem)
										:	"No due date"}
									</dd>
								</div>
								{viewingLoan.settled_date && (
									<div>
										<dt className="text-xs text-zinc-500 dark:text-zinc-400">Settled on</dt>
										<dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
											{formatAppDate(viewingLoan.settled_date, dateSystem)}
										</dd>
									</div>
								)}
								{viewingLoan.description && (
									<div className="sm:col-span-2">
										<dt className="text-xs text-zinc-500 dark:text-zinc-400">Note</dt>
										<dd className="mt-0.5 leading-relaxed text-zinc-800 dark:text-zinc-200">
											{viewingLoan.description}
										</dd>
									</div>
								)}
							</dl>

							{viewingLoan.document_url && (
								<div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
									<div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
										<Paperclip className="h-4 w-4 text-zinc-400" aria-hidden />
										<span className="text-[13px]">Attached document</span>
									</div>
									<a
										href={viewingLoan.document_url}
										target="_blank"
										rel="noopener noreferrer"
										className="text-[13px] font-medium text-emerald-700 hover:underline underline-offset-4 dark:text-emerald-400">
										View
									</a>
								</div>
							)}
						</div>
					</DialogContent>
				</Dialog>
			)}

			{/* Add / Edit record */}
			<Dialog open={showAddModal} onOpenChange={setShowAddModal}>
				<DialogContent className="sm:max-w-lg">
					<DialogHeader>
						<DialogTitle>{editingLoan ? "Edit record" : "Add record"}</DialogTitle>
						<DialogDescription>
							{editingLoan ?
								"Change the details of this loan."
							:	"Track money you lent to someone or borrowed from them."}
						</DialogDescription>
					</DialogHeader>

					<form onSubmit={handleSubmit} className="space-y-5">
						{!editingLoan && (
							<div
								role="radiogroup"
								aria-label="Type"
								className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800/80">
								<button
									type="button"
									role="radio"
									aria-checked={form.direction === "lent"}
									onClick={() => setForm((f) => ({ ...f, direction: "lent" }))}
									className={`flex items-center justify-center gap-2 rounded-md py-1.5 text-sm font-medium transition-colors ${
										form.direction === "lent" ?
											"bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100"
										:	"text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
									}`}>
									<ArrowUpRight className="h-4 w-4" aria-hidden />I lent
								</button>
								<button
									type="button"
									role="radio"
									aria-checked={form.direction === "borrowed"}
									onClick={() =>
										setForm((f) => ({ ...f, direction: "borrowed" }))
									}
									className={`flex items-center justify-center gap-2 rounded-md py-1.5 text-sm font-medium transition-colors ${
										form.direction === "borrowed" ?
											"bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100"
										:	"text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
									}`}>
									<ArrowDownLeft className="h-4 w-4" aria-hidden />I borrowed
								</button>
							</div>
						)}

						<div className="space-y-1.5">
							<Label htmlFor="amount">Amount</Label>
							<div className="relative">
								<span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500">
									{currencySymbol}
								</span>
								<Input
									id="amount"
									type="number"
									step="0.01"
									placeholder="0.00"
									value={form.amount}
									onChange={(e) =>
										setForm((f) => ({ ...f, amount: e.target.value }))
									}
									required
									className="pl-10 text-right tabular-nums"
								/>
							</div>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="person">
								{form.direction === "lent" ? "Lent to" : "Borrowed from"}
							</Label>
							<Input
								id="person"
								placeholder="Name"
								value={form.person_name}
								onChange={(e) =>
									setForm((f) => ({ ...f, person_name: e.target.value }))
								}
								required
							/>
						</div>

						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<div className="space-y-1.5">
								<Label>Account</Label>
								<Select
									value={form.account_id || accounts[0]?.id || ""}
									onValueChange={(val: string | null) =>
										setForm((f) => ({ ...f, account_id: val || "" }))
									}>
									<SelectTrigger className="w-full" aria-label="Account">
										<SelectValue placeholder="Select account">
											{(val: any) =>
												accounts.find((a) => a.id === val)?.name ||
												(val ? val : "No account")
											}
										</SelectValue>
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="">No account</SelectItem>
										{accounts.map((acc) => (
											<SelectItem key={acc.id} value={acc.id}>
												{acc.name} ({money(acc.balance)})
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>

							<div className="space-y-1.5">
								<Label>
									Due date <span className="font-normal text-zinc-500">(optional)</span>
								</Label>
								<AppDatePicker
									value={form.due_date}
									onChange={(dateISO) =>
										setForm((f) => ({ ...f, due_date: dateISO }))
									}
									placeholder="Select due date"
									className="w-full"
								/>
							</div>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="description">
								Note <span className="font-normal text-zinc-500">(optional)</span>
							</Label>
							<Input
								id="description"
								placeholder="e.g. Travel advance, split bill"
								value={form.description}
								onChange={(e) =>
									setForm((f) => ({ ...f, description: e.target.value }))
								}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="documentFile">
								Document <span className="font-normal text-zinc-500">(optional)</span>
							</Label>
							<Input
								id="documentFile"
								type="file"
								accept="image/*,.pdf"
								onChange={(e) => {
									if (e.target.files && e.target.files[0]) {
										setDocumentFile(e.target.files[0]);
									}
								}}
								className="file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-emerald-700 dark:file:text-emerald-400 hover:file:cursor-pointer"
							/>
						</div>

						{!editingLoan && form.account_id && (
							<div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
								<div className="flex items-center justify-between gap-3 p-3">
									<div className="space-y-0.5">
										<p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
											Add to transactions
										</p>
										<p className="text-xs text-zinc-500 dark:text-zinc-400">
											Logs a matching{" "}
											{form.direction === "lent" ? "expense" : "income"} entry
											in your history.
										</p>
									</div>
									<Switch
										checked={form.recordTransaction}
										onCheckedChange={(checked) =>
											setForm((f) => ({
												...f,
												recordTransaction: Boolean(checked),
											}))
										}
										aria-label="Add to transactions"
									/>
								</div>

								<div className="flex items-center justify-between gap-3 p-3">
									<div className="space-y-0.5">
										<p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
											{form.direction === "lent" ?
												"Deduct from account balance"
											:	"Add to account balance"}
										</p>
										<p className="text-xs text-zinc-500 dark:text-zinc-400">
											{form.direction === "lent" ? "Subtracts" : "Adds"}{" "}
											{form.amount ?
												money(Number(form.amount))
											:	"the amount"}{" "}
											{form.direction === "lent" ? "from" : "to"}{" "}
											{accounts.find((a) => a.id === form.account_id)?.name ||
												"the selected account"}
											.
										</p>
									</div>
									<Switch
										checked={form.updateAccountBalance}
										onCheckedChange={(checked) =>
											setForm((f) => ({
												...f,
												updateAccountBalance: Boolean(checked),
											}))
										}
										aria-label="Update account balance"
									/>
								</div>
							</div>
						)}

						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={() => setShowAddModal(false)}
								disabled={isSubmitting}>
								Cancel
							</Button>
							<Button type="submit" disabled={isSubmitting}>
								{isSubmitting && <Loader2 className="animate-spin" />}
								{editingLoan ? "Save changes" : "Add record"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			{/* Settle / record repayment */}
			{settlingLoan && (
				<Dialog
					open={Boolean(settlingLoan)}
					onOpenChange={() => setSettlingLoan(null)}>
					<DialogContent className="sm:max-w-lg">
						<DialogHeader>
							<DialogTitle>Record repayment</DialogTitle>
							<DialogDescription>
								Log a full or partial repayment{" "}
								{settlingLoan.direction === "lent" ? "from" : "to"}{" "}
								{settlingLoan.person_name}.
							</DialogDescription>
						</DialogHeader>

						<div className="space-y-5">
							<dl className="space-y-2 rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800">
								<div className="flex items-center justify-between">
									<dt className="text-zinc-500 dark:text-zinc-400">Original amount</dt>
									<dd className="tabular-nums text-zinc-900 dark:text-zinc-100">
										{money(settlingLoan.amount)}
									</dd>
								</div>
								<div className="flex items-center justify-between border-t border-zinc-100 pt-2 dark:border-zinc-800">
									<dt className="font-medium text-zinc-900 dark:text-zinc-100">Outstanding</dt>
									<dd
										className={`font-semibold tabular-nums ${
											settlingLoan.direction === "lent" ?
												"text-emerald-600 dark:text-emerald-400"
											:	"text-rose-600 dark:text-rose-400"
										}`}>
										{settlingLoan.direction === "lent" ? "+" : "−"}
										{money(settlingLoan.balance)}
									</dd>
								</div>
							</dl>

							<div className="space-y-1.5">
								<Label htmlFor="settleAmt">Amount paid</Label>
								<div className="relative">
									<span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500">
										{currencySymbol}
									</span>
									<Input
										id="settleAmt"
										type="number"
										min="1"
										max={settlingLoan.balance}
										step="0.01"
										value={settleAmount}
										onChange={(e) => setSettleAmount(e.target.value)}
										className="pl-10 text-right tabular-nums"
										required
									/>
								</div>
								<div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
									<span>Full or partial amount</span>
									<button
										type="button"
										onClick={() =>
											setSettleAmount(String(settlingLoan.balance))
										}
										className="font-medium text-emerald-700 hover:underline underline-offset-4 dark:text-emerald-400">
										Use full balance ({money(settlingLoan.balance)})
									</button>
								</div>
							</div>

							{accounts.length > 0 && (
								<div className="space-y-1.5">
									<Label>
										{settlingLoan.direction === "lent" ?
											"Received into"
										:	"Paid from"}
									</Label>
									<Select
										value={settleAccountId}
										onValueChange={(val: string | null) =>
											setSettleAccountId(val || "")
										}>
										<SelectTrigger className="w-full" aria-label="Account">
											<SelectValue placeholder="Select account">
												{(val: any) =>
													accounts.find((a) => a.id === val)?.name ||
													"No account"
												}
											</SelectValue>
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="">No account</SelectItem>
											{accounts.map((acc) => (
												<SelectItem key={acc.id} value={acc.id}>
													{acc.name} ({money(acc.balance)})
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
							)}

							{settleAccountId && (
								<div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
									<div className="flex items-center justify-between gap-3 p-3">
										<div className="space-y-0.5">
											<p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
												Add to transactions
											</p>
											<p className="text-xs text-zinc-500 dark:text-zinc-400">
												Logs {settlingLoan.direction === "lent" ? "an income" : "an expense"}{" "}
												entry in your history.
											</p>
										</div>
										<Switch
											checked={settleRecordTx}
											onCheckedChange={(checked) =>
												setSettleRecordTx(Boolean(checked))
											}
											aria-label="Add to transactions"
										/>
									</div>

									<div className="flex items-center justify-between gap-3 p-3">
										<div className="space-y-0.5">
											<p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
												{settlingLoan.direction === "lent" ?
													"Add to account balance"
												:	"Deduct from account balance"}
											</p>
											<p className="text-xs text-zinc-500 dark:text-zinc-400">
												Updates the balance of{" "}
												{accounts.find((a) => a.id === settleAccountId)?.name ||
													"the selected account"}
												.
											</p>
										</div>
										<Switch
											checked={settleUpdateBalance}
											onCheckedChange={(checked) =>
												setSettleUpdateBalance(Boolean(checked))
											}
											aria-label="Update account balance"
										/>
									</div>
								</div>
							)}

							<DialogFooter>
								<Button
									type="button"
									variant="outline"
									onClick={() => setSettlingLoan(null)}
									disabled={isSubmitting}>
									Cancel
								</Button>
								<Button onClick={handleSettle} disabled={isSubmitting}>
									{isSubmitting && <Loader2 className="animate-spin" />}
									{Number(settleAmount) >= settlingLoan.balance ?
										"Mark as settled"
									:	"Record payment"}
								</Button>
							</DialogFooter>
						</div>
					</DialogContent>
				</Dialog>
			)}

			{/* Delete confirmation */}
			<ConfirmDeleteModal
				isOpen={Boolean(pendingDeleteLoan)}
				onClose={() => setPendingDeleteLoan(null)}
				onConfirm={handleDelete}
				isLoading={isDeleting}
				title="Delete this record?"
				description={`This permanently removes the record for "${pendingDeleteLoan?.person_name}".`}
				showRevertBalanceCheckbox={Boolean(pendingDeleteLoan?.account_id)}
			/>

			{/* Standard header action modals */}
			<AddTransactionModal
				isOpen={isAddTransactionOpen}
				onClose={() => setIsAddTransactionOpen(false)}
			/>
			<AddAccountModal
				isOpen={isAddAccountOpen}
				onClose={() => setIsAddAccountOpen(false)}
			/>
		</PageLayout>
	);
}
