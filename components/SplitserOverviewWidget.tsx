"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/ui/section-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { SplitserIcon } from "@/components/SplitserIcon";
import { ConnectSplitserModal } from "@/components/ConnectSplitserModal";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoadingState } from "@/components/PageLoadingState";
import { formatNepalCurrency } from "@/lib/utils";
import { adToBs, formatAppDate, getMonthName } from "@/lib/utils/nepaliDate";
import { useBudget } from "@/lib/context/BudgetContext";
import { toast } from "@/components/ui/toast";
import {
	Bar,
	CartesianGrid,
	Line,
	LineChart,
	Cell,
	Pie,
	PieChart as RePieChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import {
	RefreshCw,
	ArrowUpRight,
	ArrowDownLeft,
	ChevronLeft,
	ChevronRight,
	Unlink,
} from "lucide-react";
import type {
	SplitserList,
	SplitserMember,
	SplitserSettleCommitment,
	SplitserExpenseItem,
} from "@/lib/types/budget";

interface SplitserOverviewWidgetProps {
	isAmountHidden?: boolean;
}

export function SplitserOverviewWidget({
	isAmountHidden = false,
}: SplitserOverviewWidgetProps) {
	const { dateSystem } = useBudget();
	const [isConnected, setIsConnected] = useState(false);
	const [isLoading, setIsLoading] = useState(true);
	const [isSyncing, setIsSyncing] = useState(false);
	const [isModalOpen, setIsModalOpen] = useState(false);
	const [isDisconnectModalOpen, setIsDisconnectModalOpen] = useState(false);
	const [isDisconnecting, setIsDisconnecting] = useState(false);
	const [accountEmail, setAccountEmail] = useState("");
	const [lists, setLists] = useState<SplitserList[]>([]);
	const [totalNetBalance, setTotalNetBalance] = useState(0);
	const [selectedListId, setSelectedListId] = useState<string | null>(null);
	const [activeTab, setActiveTab] = useState<
		"members" | "settles" | "expenses" | "analytics"
	>("members");
	const [analyticsCategory, setAnalyticsCategory] = useState("all");
	const [analyticsRange, setAnalyticsRange] = useState("all");
	const [analyticsGroupBy, setAnalyticsGroupBy] = useState("month");
	const [expenseDateRange, setExpenseDateRange] = useState("all");
	const [expenseMonth, setExpenseMonth] = useState("all");
	const [expenseYear, setExpenseYear] = useState("all");
	const [expenseOwner, setExpenseOwner] = useState("current");
	const [expensePage, setExpensePage] = useState(1);
	const EXPENSES_PER_PAGE = 10;

	const fetchData = useCallback(
		async (force = false) => {
			try {
				if (force) setIsSyncing(true);
				else setIsLoading(true);

				const res = await fetch(`/api/v1/splitser?force=${force}`);
				const data = await res.json();

				if (data.connected) {
					setIsConnected(true);
					setAccountEmail(data.account?.email || "");
					setLists(data.data?.lists || []);
					setTotalNetBalance(data.data?.totalNetBalance || 0);

					if (!selectedListId && data.data?.lists?.length > 0) {
						setSelectedListId(data.data.lists[0].id);
					} else if (
						data.data?.lists?.length > 0 &&
						!data.data.lists.some(
							(list: SplitserList) => list.id === selectedListId,
						)
					) {
						setSelectedListId(data.data.lists[0].id);
					}
				} else {
					setIsConnected(false);
					setLists([]);
					setTotalNetBalance(0);
				}
				return true;
			} catch {
				return false;
			} finally {
				setIsLoading(false);
				setIsSyncing(false);
			}
		},
		[selectedListId],
	);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	const selectedList = lists.find((l) => l.id === selectedListId) || null;
	const members = [...(selectedList?.members || [])].sort(
		(a, b) => (b.balance || 0) - (a.balance || 0),
	);
	const settles = selectedList?.settles || [];
	const expenses = selectedList?.expenses || [];

	const currentOwnerName = selectedList?.current_member_name || "Current user";
	const currentMember =
		members.find((m) => m.id === selectedList?.current_member_id) || null;
	const selectedOwnerMember =
		members.find((m) => m.id === expenseOwner) || null;

	const allMembersMap = new Map<string, string>();
	members.forEach((m) => {
		if (m.id) allMembersMap.set(m.id, m.nickname || m.full_name || "Member");
	});
	expenses.forEach((expense) => {
		if (expense.payed_by_id) {
			allMembersMap.set(expense.payed_by_id, expense.payed_by_nickname);
		}
	});
	const expenseOwners = Array.from(allMembersMap.entries()).sort(
		([, first], [, second]) => first.localeCompare(second),
	);

	const filteredSettles = settles.filter((settle) => {
		if (settle.state !== "unpaid") return false;
		if (expenseOwner === "all") return true;

		const targetId =
			expenseOwner === "current" ?
				selectedList?.current_member_id
			:	expenseOwner;
		const targetName = (
			expenseOwner === "current" ?
				currentMember?.nickname || selectedList?.current_member_name || ""
			:	selectedOwnerMember?.nickname ||
				expenseOwners.find(([id]) => id === expenseOwner)?.[1] ||
				""
		).toLowerCase();

		const payerId = settle.payer?.member_id || settle.payer?.user_id;
		const payerName = (settle.payer?.nickname || "").toLowerCase();

		const beneficiaryId =
			settle.beneficiary?.member_id || settle.beneficiary?.user_id;
		const beneficiaryName = (settle.beneficiary?.nickname || "").toLowerCase();

		const matchesPayer =
			(targetId && payerId && targetId === payerId) ||
			(targetName && payerName && targetName === payerName);

		const matchesBeneficiary =
			(targetId && beneficiaryId && targetId === beneficiaryId) ||
			(targetName && beneficiaryName && targetName === beneficiaryName);

		return matchesPayer || matchesBeneficiary;
	});
	const memberSpentTotal = members.reduce(
		(total, member) => total + (member.expense_total || 0),
		0,
	);
	const memberShareTotal = members.reduce(
		(total, member) => total + (member.cost_total || 0),
		0,
	);
	const memberBalanceTotal = members.reduce(
		(total, member) => total + (member.balance || 0),
		0,
	);
	const expenseCategories = Array.from(
		new Set(expenses.map((expense) => expense.category_name || "Other")),
	).sort();
	const analyticsExpenses = expenses.filter((expense) => {
		if (
			expenseOwner === "current" &&
			expense.payed_by_id !== selectedList?.current_member_id
		)
			return false;
		if (
			expenseOwner !== "current" &&
			expenseOwner !== "all" &&
			expense.payed_by_id !== expenseOwner
		)
			return false;
		if (
			analyticsCategory !== "all" &&
			(expense.category_name || "Other") !== analyticsCategory
		) {
			return false;
		}
		if (analyticsRange === "all" || !expense.payed_on) return true;
		const cutoff = new Date();
		cutoff.setDate(cutoff.getDate() - Number(analyticsRange));
		return new Date(`${expense.payed_on}T23:59:59`) >= cutoff;
	});
	const expenseYears = Array.from(
		new Set(
			expenses
				.map((expense) => {
					if (!expense.payed_on) return null;
					return dateSystem === "BS" ?
							String(adToBs(expense.payed_on).year)
						:	expense.payed_on.slice(0, 4);
				})
				.filter(Boolean),
		),
	).sort((first, second) => Number(second) - Number(first));
	const getExpenseCalendarParts = (date: string) => {
		if (dateSystem === "BS") {
			const nepaliDate = adToBs(date);
			return { year: String(nepaliDate.year), month: String(nepaliDate.month) };
		}
		const parsedDate = new Date(`${date}T12:00:00`);
		return {
			year: String(parsedDate.getFullYear()),
			month: String(parsedDate.getMonth()),
		};
	};
	const currentCalendarParts = getExpenseCalendarParts(
		new Date().toISOString().slice(0, 10),
	);
	const filteredExpenses = expenses.filter((expense) => {
		if (
			expenseOwner === "current" &&
			expense.payed_by_id !== selectedList?.current_member_id
		)
			return false;
		if (
			expenseOwner !== "current" &&
			expenseOwner !== "all" &&
			expense.payed_by_id !== expenseOwner
		)
			return false;
		if (!expense.payed_on) return expenseDateRange === "all";
		const { year, month } = getExpenseCalendarParts(expense.payed_on);
		if (expenseYear !== "all" && year !== expenseYear) return false;
		if (expenseMonth !== "all" && month !== expenseMonth) return false;
		if (expenseDateRange === "month")
			return (
				year === currentCalendarParts.year &&
				month === currentCalendarParts.month
			);
		if (expenseDateRange === "year") return year === currentCalendarParts.year;
		return true;
	});

	const filteredExpenseTotal = filteredExpenses.reduce(
		(total, expense) => total + expense.amount,
		0,
	);
	const totalExpensePages =
		Math.ceil(filteredExpenses.length / EXPENSES_PER_PAGE) || 1;
	const safeExpensePage = Math.min(Math.max(expensePage, 1), totalExpensePages);
	const expenseStartIndex = (safeExpensePage - 1) * EXPENSES_PER_PAGE;
	const expenseEndIndex = Math.min(
		expenseStartIndex + EXPENSES_PER_PAGE,
		filteredExpenses.length,
	);
	const paginatedExpenses = filteredExpenses.slice(
		expenseStartIndex,
		expenseEndIndex,
	);

	const analyticsTotal = analyticsExpenses.reduce(
		(total, expense) => total + expense.amount,
		0,
	);
	const categoryChartData = Object.entries(
		analyticsExpenses.reduce<Record<string, number>>((totals, expense) => {
			const category = expense.category_name || "Other";
			totals[category] = (totals[category] || 0) + expense.amount;
			return totals;
		}, {}),
	)
		.sort(([, first], [, second]) => second - first)
		.map(([name, amount]) => ({ name, amount }));
	const timelineData = Object.entries(
		analyticsExpenses.reduce<Record<string, number>>((totals, expense) => {
			const date = expense.payed_on || "Unknown date";
			const key = analyticsGroupBy === "month" ? date.slice(0, 7) : date;
			totals[key] = (totals[key] || 0) + expense.amount;
			return totals;
		}, {}),
	)
		.sort(([first], [second]) => first.localeCompare(second))
		.map(([date, amount]) => ({
			date:
				analyticsGroupBy === "month" ?
					formatAppDate(`${date.slice(0, 7)}-01`, dateSystem, {
						format: "short",
					})
				:	formatAppDate(date, dateSystem, { format: "short" }),
			amount,
		}));
	const analyticsColors = [
		"#059669",
		"#2563eb",
		"#e11d48",
		"#0891b2",
		"#d97706",
		"#7c3aed",
		"#db2777",
		"#0d9488",
	];
	const pieData = categoryChartData.map((item, index) => ({
		...item,
		color: analyticsColors[index % analyticsColors.length],
	}));
	const AnalyticsTooltip = ({ active, payload, label }: any) => {
		if (!active || !payload?.length) return null;
		return (
			<div className="min-w-[150px] rounded-lg border border-zinc-200 bg-white p-2.5 text-xs shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
				{label && (
					<p className="mb-1.5 font-medium text-zinc-700 dark:text-zinc-300">
						{label}
					</p>
				)}
				{payload.map((entry: any) => (
					<div
						key={entry.dataKey || entry.name}
						className="flex items-center justify-between gap-3">
						<span className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
							<span
								className="h-2 w-2 rounded-full"
								style={{
									backgroundColor:
										entry.color || entry.payload?.color || "#059669",
								}}
							/>
							{entry.name || entry.payload?.name}
						</span>
						<strong className="font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
							{isAmountHidden ?
								"Rs. XXXXX"
							:	formatNepalCurrency(Number(entry.value))}
						</strong>
					</div>
				))}
			</div>
		);
	};

	const handleSync = async () => {
		toast.add({
			title: "Syncing Splitser",
			description: "Fetching your latest groups, balances, and expenses.",
			type: "info",
		});
		try {
			const synced = await fetchData(true);
			if (synced) {
				toast.add({
					title: "Splitser synced",
					description: "Your groups and balances are up to date.",
					type: "success",
				});
			} else {
				throw new Error("Could not refresh your Splitser data.");
			}
		} catch {
			toast.add({
				title: "Sync failed",
				description: "Could not refresh your Splitser data.",
				type: "error",
			});
		}
	};

	const handleDisconnect = async () => {
		setIsDisconnecting(true);
		try {
			const res = await fetch("/api/v1/splitser", { method: "DELETE" });
			const data = await res.json();
			if (!res.ok)
				throw new Error(data.error || "Could not disconnect Splitser.");

			setIsDisconnectModalOpen(false);
			setIsConnected(false);
			setLists([]);
			setTotalNetBalance(0);
			setSelectedListId(null);
			toast.add({
				title: "Splitser disconnected",
				description: "Your Splitser account has been removed from Bachat.",
				type: "success",
			});
		} catch (error: any) {
			toast.add({
				title: "Disconnect failed",
				description: error.message || "Could not disconnect Splitser.",
				type: "error",
			});
		} finally {
			setIsDisconnecting(false);
		}
	};

	const money = (value: number) =>
		isAmountHidden ? "Rs. XXXXX" : formatNepalCurrency(value);
	const signedMoney = (value: number) =>
		`${value > 0 ? "+" : value < 0 ? "−" : ""}${money(Math.abs(value))}`;
	const toneClass = (value: number) =>
		value > 0 ? "text-emerald-600 dark:text-emerald-400"
		: value < 0 ? "text-rose-600 dark:text-rose-400"
		: "text-zinc-900 dark:text-zinc-100";
	const unsettledCount = lists.reduce(
		(acc, l) =>
			acc + (l.settles?.filter((s) => s.state === "unpaid")?.length || 0),
		0,
	);
	const tableHeadClass =
		"border-b border-zinc-100 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:text-zinc-400";
	const renderAvatar = (
		src: string | null | undefined,
		label: string,
		className = "h-8 w-8",
	) => (
		<span
			className={`flex ${className} shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300`}>
			{src ?
				<img src={src} alt={label} className="h-full w-full object-cover" />
			:	label.slice(0, 2).toUpperCase() || "?"}
		</span>
	);
	const renderOwnerSelect = (resetPage = false) => (
		<Select
			value={expenseOwner}
			onValueChange={(value) => {
				if (value) {
					setExpenseOwner(value);
					if (resetPage) setExpensePage(1);
				}
			}}>
			<SelectTrigger className="h-9 w-[150px]" aria-label="Member">
				<SelectValue placeholder="Current user" />
			</SelectTrigger>
			<SelectContent>
				<SelectItem value="all">All members</SelectItem>
				<SelectItem value="current">{currentOwnerName}</SelectItem>
				{expenseOwners
					.filter(([id]) => id !== selectedList?.current_member_id)
					.map(([id, name]) => (
						<SelectItem key={id} value={id}>
							{name}
						</SelectItem>
					))}
			</SelectContent>
		</Select>
	);

	// Empty / connect state
	if (!isConnected && !isLoading) {
		return (
			<div className="space-y-6">
				<PageHeader
					title="Splitser"
					description="Shared expenses, group balances and pending settlements"
				/>
				<Card className="p-0">
					<EmptyState
						icon={SplitserIcon}
						title="Splitser is not connected"
						description="Link your Splitser account to see group expenses, balances and settlements in Bachat."
						action={
							<Button onClick={() => setIsModalOpen(true)}>
								<SplitserIcon className="h-4 w-4" />
								Connect Splitser
							</Button>
						}
					/>
				</Card>
				<ConnectSplitserModal
					isOpen={isModalOpen}
					onClose={() => setIsModalOpen(false)}
					onConnected={() => fetchData(true)}
					isConnected={false}
				/>
			</div>
		);
	}

	if (isLoading) {
		return (
			<PageLoadingState
				title="Loading Splitser"
				subtitle="Fetching groups, balances, and shared settlements"
			/>
		);
	}

	return (
		<div className="space-y-6">
			<PageHeader
				title="Splitser"
				description="Shared expenses, group balances and pending settlements"
				actions={
					<>
						<Button
							variant="outline"
							onClick={handleSync}
							disabled={isSyncing}>
							<RefreshCw className={isSyncing ? "animate-spin" : ""} />
							{isSyncing ? "Syncing…" : "Sync now"}
						</Button>
						<Button
							variant="ghost"
							onClick={() => setIsDisconnectModalOpen(true)}>
							<Unlink />
							Disconnect
						</Button>
					</>
				}
			/>

			{/* Balances first */}
			<Card className="p-0 gap-0">
				<div className="grid grid-cols-1 divide-y divide-zinc-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-zinc-800">
					<div className="p-5">
						<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
							Net balance
						</p>
						<p
							className={`mt-1 text-2xl font-semibold tabular-nums ${toneClass(totalNetBalance)}`}>
							{signedMoney(totalNetBalance)}
						</p>
						<p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
							{totalNetBalance > 0 ?
								"Others owe you overall"
							: totalNetBalance < 0 ?
								"You owe others overall"
							:	"All group balances settled"}
						</p>
					</div>
					<div className="p-5">
						<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
							Groups
						</p>
						<p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-white">
							{lists.length}
						</p>
						<p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
							Active expense groups
						</p>
					</div>
					<div className="p-5">
						<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
							Unsettled
						</p>
						<p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-white">
							{unsettledCount}
						</p>
						<p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
							Pending settlements
						</p>
					</div>
				</div>
			</Card>

			{selectedList && (
				<Tabs
					value={activeTab}
					onValueChange={(value) =>
						setActiveTab(
							value as "members" | "settles" | "expenses" | "analytics",
						)
					}
					className="gap-4">
					<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
						{lists.length > 0 && (
							<Select
								value={selectedListId ?? undefined}
								onValueChange={(value) => {
									setSelectedListId(value);
									setActiveTab("members");
								}}>
								<SelectTrigger
									className="h-9 min-w-[200px] max-w-[280px]"
									aria-label="Group">
									<SelectValue placeholder="Select group" />
								</SelectTrigger>
								<SelectContent className="max-h-[260px]">
									{lists.map((list) => (
										<SelectItem key={list.id} value={list.id}>
											<div className="flex w-full items-center gap-2">
												{renderAvatar(list.image_url, list.name || "S", "h-5 w-5")}
												<span className="truncate">{list.name}</span>
											</div>
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						)}
						<TabsList>
							<TabsTrigger value="members">Balances</TabsTrigger>
							<TabsTrigger value="settles">Settlements</TabsTrigger>
							<TabsTrigger value="expenses">Expenses</TabsTrigger>
							<TabsTrigger value="analytics">Analytics</TabsTrigger>
						</TabsList>
					</div>

					{/* Members / balances */}
					{activeTab === "members" && (
						<Card className="p-0 gap-0 overflow-hidden">
							<div className="overflow-x-auto">
								<table className="w-full min-w-[540px] border-collapse text-left text-sm">
									<thead>
										<tr className={tableHeadClass}>
											<th className="py-3 pl-4 pr-3 font-medium">Member</th>
											<th className="px-3 py-3 text-right font-medium">Paid</th>
											<th className="px-3 py-3 text-right font-medium">Share</th>
											<th className="py-3 pl-3 pr-4 text-right font-medium">
												Balance
											</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
										{members.map((member: SplitserMember) => (
											<tr
												key={member.id}
												className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
												<td className="py-2.5 pl-4 pr-3">
													<div className="flex items-center gap-2.5">
														{renderAvatar(
															member.avatar_url,
															member.initials ||
																member.nickname?.substring(0, 2) ||
																"?",
														)}
														<div className="min-w-0">
															<p className="truncate font-medium text-zinc-900 dark:text-zinc-100">
																{member.nickname}
															</p>
															{member.full_name &&
																member.full_name !== member.nickname && (
																	<p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
																		{member.full_name}
																	</p>
																)}
														</div>
													</div>
												</td>
												<td className="px-3 py-2.5 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
													{money(member.expense_total || 0)}
												</td>
												<td className="px-3 py-2.5 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
													{money(member.cost_total || 0)}
												</td>
												<td
													className={`py-2.5 pl-3 pr-4 text-right font-medium tabular-nums ${toneClass(member.balance || 0)}`}>
													{signedMoney(member.balance || 0)}
												</td>
											</tr>
										))}
									</tbody>
									<tfoot>
										<tr className="border-t border-zinc-200 font-medium dark:border-zinc-800">
											<td className="py-3 pl-4 pr-3 text-zinc-900 dark:text-zinc-100">
												Total
											</td>
											<td className="px-3 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
												{money(memberSpentTotal)}
											</td>
											<td className="px-3 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
												{money(memberShareTotal)}
											</td>
											<td className="py-3 pl-3 pr-4 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
												{money(memberBalanceTotal)}
											</td>
										</tr>
									</tfoot>
								</table>
							</div>
						</Card>
					)}

					{activeTab === "settles" && (
						<div className="space-y-3">
							<SectionHeader
								title="Settlements"
								description="Unpaid settlements for the selected member"
								actions={renderOwnerSelect()}
							/>

							<Card className="p-0 gap-0 overflow-hidden">
								{filteredSettles.length === 0 ?
									<EmptyState
										icon={ArrowDownLeft}
										title="Nothing to settle"
										description="There are no unpaid settlements for this person."
									/>
								:	<ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
										{filteredSettles.map((settle: SplitserSettleCommitment) => {
											const targetId =
												expenseOwner === "current" ?
													selectedList?.current_member_id
												:	expenseOwner;
											const targetName = (
												expenseOwner === "current" ?
													currentMember?.nickname ||
													selectedList?.current_member_name ||
													""
												:	selectedOwnerMember?.nickname ||
													expenseOwners.find(([id]) => id === expenseOwner)?.[1] ||
													""
											).toLowerCase();

											const isPayer =
												Boolean(
													targetId &&
														(settle.payer?.member_id === targetId ||
															settle.payer?.user_id === targetId),
												) ||
												Boolean(
													targetName &&
														settle.payer?.nickname?.toLowerCase() === targetName,
												);
											const isBeneficiary =
												Boolean(
													targetId &&
														(settle.beneficiary?.member_id === targetId ||
															settle.beneficiary?.user_id === targetId),
												) ||
												Boolean(
													targetName &&
														settle.beneficiary?.nickname?.toLowerCase() ===
															targetName,
												);
											void isPayer;
											const direction =
												expenseOwner === "all" ? 0
												: isBeneficiary ? 1
												: -1;

											return (
												<li
													key={settle.id}
													className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
													<div className="flex min-w-0 items-center gap-3">
														{direction > 0 ?
															<ArrowDownLeft
																className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
																aria-hidden
															/>
														:	<ArrowUpRight
																className={`h-4 w-4 shrink-0 ${direction < 0 ? "text-rose-600 dark:text-rose-400" : "text-zinc-400"}`}
																aria-hidden
															/>
														}
														<div className="min-w-0">
															<p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
																{settle.payer.nickname}
																<ChevronRight
																	className="mx-1 inline h-3.5 w-3.5 text-zinc-400"
																	aria-hidden
																/>
																{settle.beneficiary.nickname}
															</p>
															<p className="text-[13px] text-zinc-500 dark:text-zinc-400">
																{settle.payer.nickname} owes{" "}
																{settle.beneficiary.nickname}
															</p>
														</div>
													</div>
													<div className="flex shrink-0 items-center gap-3">
														<Badge variant="warning">Unpaid</Badge>
														<span
															className={`text-sm font-medium tabular-nums ${toneClass(direction)}`}>
															{direction > 0 ? "+" : direction < 0 ? "−" : ""}
															{money(settle.amount)}
														</span>
													</div>
												</li>
											);
										})}
									</ul>
								}
							</Card>
						</div>
					)}

					{activeTab === "analytics" && (
						<div className="space-y-4">
							<SectionHeader
								title="Spending analytics"
								description="Expenses paid in this group, by category and over time"
							/>
							<div className="flex flex-wrap gap-2">
								{renderOwnerSelect()}
								<Select
									value={analyticsCategory}
									onValueChange={(value) =>
										value && setAnalyticsCategory(value)
									}>
									<SelectTrigger className="h-9 w-[160px]" aria-label="Category">
										<SelectValue placeholder="All categories" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="all">All categories</SelectItem>
										{expenseCategories.map((category) => (
											<SelectItem key={category} value={category}>
												{category}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<Select
									value={analyticsRange}
									onValueChange={(value) => value && setAnalyticsRange(value)}>
									<SelectTrigger className="h-9 w-[140px]" aria-label="Date range">
										<SelectValue placeholder="All time" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="all">All time</SelectItem>
										<SelectItem value="30">Last 30 days</SelectItem>
										<SelectItem value="90">Last 90 days</SelectItem>
										<SelectItem value="365">Last 12 months</SelectItem>
									</SelectContent>
								</Select>
								<Select
									value={analyticsGroupBy}
									onValueChange={(value) =>
										value && setAnalyticsGroupBy(value)
									}>
									<SelectTrigger className="h-9 w-[120px]" aria-label="Group by">
										<SelectValue placeholder="Monthly" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="month">Monthly</SelectItem>
										<SelectItem value="day">Daily</SelectItem>
									</SelectContent>
								</Select>
							</div>

							<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
								<Card>
									<h3 className="text-[15px] font-semibold text-zinc-900 dark:text-white">
										Spending by category
									</h3>
									<div className="flex min-h-[260px] flex-col items-center gap-4 sm:flex-row">
										{pieData.length === 0 ?
											<p className="w-full py-20 text-center text-sm text-zinc-500 dark:text-zinc-400">
												No expenses match these filters.
											</p>
										:	<>
												<div className="h-[230px] w-full shrink-0 sm:w-1/2">
													<ResponsiveContainer width="100%" height="100%">
														<RePieChart>
															<Pie
																data={pieData}
																dataKey="amount"
																nameKey="name"
																cx="50%"
																cy="50%"
																innerRadius={56}
																outerRadius={86}
																paddingAngle={2}>
																{pieData.map((entry) => (
																	<Cell
																		key={entry.name}
																		fill={entry.color}
																		stroke="none"
																	/>
																))}
															</Pie>
															<Tooltip content={<AnalyticsTooltip />} />
														</RePieChart>
													</ResponsiveContainer>
												</div>
												<ul className="max-h-[230px] w-full space-y-0.5 overflow-y-auto sm:w-1/2">
													{pieData.map((item) => {
														const percentage =
															analyticsTotal > 0 ?
																Math.round((item.amount / analyticsTotal) * 100)
															:	0;
														return (
															<li
																key={item.name}
																className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[13px] hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
																<span className="flex min-w-0 items-center gap-2">
																	<span
																		className="h-2 w-2 shrink-0 rounded-full"
																		style={{ backgroundColor: item.color }}
																		aria-hidden
																	/>
																	<span className="truncate text-zinc-700 dark:text-zinc-300">
																		{item.name}
																	</span>
																	<span className="shrink-0 text-xs text-zinc-500 tabular-nums">
																		{percentage}%
																	</span>
																</span>
																<span className="shrink-0 font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
																	{money(item.amount)}
																</span>
															</li>
														);
													})}
												</ul>
											</>
										}
									</div>
								</Card>
								<Card>
									<h3 className="text-[15px] font-semibold text-zinc-900 dark:text-white">
										Spending over time
									</h3>
									<div className="h-[260px] w-full">
										{timelineData.length === 0 ?
											<p className="py-20 text-center text-sm text-zinc-500 dark:text-zinc-400">
												No expenses match these filters.
											</p>
										:	<ResponsiveContainer width="100%" height="100%">
												<LineChart
													data={timelineData}
													margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
													<CartesianGrid
														strokeDasharray="3 3"
														vertical={false}
														stroke="rgba(128,128,128,0.12)"
													/>
													<XAxis
														dataKey="date"
														tick={{ fontSize: 12, fill: "#71717a" }}
														axisLine={false}
														tickLine={false}
													/>
													<YAxis
														tick={{ fontSize: 12, fill: "#71717a" }}
														tickFormatter={(value) =>
															isAmountHidden ? "•••"
															: `Rs.${value >= 1000 ? `${Math.round(value / 1000)}k` : value}`
														}
														axisLine={false}
														tickLine={false}
													/>
													<Tooltip content={<AnalyticsTooltip />} />
													<Line
														type="monotone"
														dataKey="amount"
														stroke="#059669"
														strokeWidth={2}
														dot={{ r: 3, fill: "#059669" }}
													/>
												</LineChart>
											</ResponsiveContainer>
										}
									</div>
								</Card>
							</div>
						</div>
					)}

					{activeTab === "expenses" && (
						<div className="space-y-3">
							<SectionHeader
								title="Expenses"
								description="Every expense recorded in this group"
							/>
							<div className="flex flex-wrap gap-2">
								{renderOwnerSelect(true)}
								<Select
									value={expenseDateRange}
									onValueChange={(value) => {
										if (value) {
											setExpenseDateRange(value);
											setExpensePage(1);
										}
									}}>
									<SelectTrigger className="h-9 w-[130px]" aria-label="Date range">
										<SelectValue placeholder="All time" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="all">All time</SelectItem>
										<SelectItem value="month">This month</SelectItem>
										<SelectItem value="year">This year</SelectItem>
									</SelectContent>
								</Select>
								<Select
									value={expenseMonth}
									onValueChange={(value) => {
										if (value) {
											setExpenseMonth(value);
											setExpensePage(1);
										}
									}}>
									<SelectTrigger className="h-9 w-[130px]" aria-label="Month">
										<SelectValue placeholder="All months" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="all">All months</SelectItem>
										{Array.from({ length: 12 }, (_, index) => (
											<SelectItem key={index} value={String(index)}>
												{getMonthName(index, dateSystem)}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<Select
									value={expenseYear}
									onValueChange={(value) => {
										if (value) {
											setExpenseYear(value);
											setExpensePage(1);
										}
									}}>
									<SelectTrigger className="h-9 w-[115px]" aria-label="Year">
										<SelectValue placeholder="All years" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="all">All years</SelectItem>
										{expenseYears.map((year) => (
											<SelectItem key={year} value={year!}>
												{year}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							<Card className="p-0 gap-0 overflow-hidden">
								<div className="overflow-x-auto">
									<table className="w-full min-w-[620px] border-collapse text-left text-sm">
										<thead>
											<tr className={tableHeadClass}>
												<th className="py-3 pl-4 pr-3 font-medium">Description</th>
												<th className="px-3 py-3 font-medium">Paid by</th>
												<th className="px-3 py-3 font-medium">Split with</th>
												<th className="px-3 py-3 font-medium">Date</th>
												<th className="py-3 pl-3 pr-4 text-right font-medium">
													Amount
												</th>
											</tr>
										</thead>
										<tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
											{paginatedExpenses.length === 0 ?
												<tr>
													<td colSpan={5}>
														<EmptyState
															title="No expenses"
															description="No expenses match these filters."
														/>
													</td>
												</tr>
											:	paginatedExpenses.map((exp: SplitserExpenseItem) => {
													const payer = members.find(
														(member) => member.id === exp.payed_by_id,
													);
													const payerName =
														payer?.nickname || exp.payed_by_nickname || "Unknown";
													return (
														<tr
															key={exp.id}
															className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
															<td className="py-2.5 pl-4 pr-3">
																<p className="font-medium text-zinc-900 dark:text-zinc-100">
																	{exp.name}
																</p>
																<p className="text-xs text-zinc-500 dark:text-zinc-400">
																	{exp.category_name || "Other"}
																</p>
															</td>
															<td className="px-3 py-2.5">
																<div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
																	{renderAvatar(payer?.avatar_url, payerName, "h-6 w-6")}
																	<span className="truncate">{payerName}</span>
																</div>
															</td>
															<td className="px-3 py-2.5">
																<div className="flex items-center -space-x-1.5">
																	{exp.shares?.map((share, index) => {
																		const shareMember = members.find(
																			(member) =>
																				member.nickname === share.member_nickname,
																		);
																		return (
																			<span
																				key={`${share.member_nickname}-${index}`}
																				title={`${share.member_nickname}: ${money(share.amount)}`}
																				className="rounded-full ring-2 ring-white dark:ring-zinc-900">
																				{renderAvatar(
																					shareMember?.avatar_url,
																					share.member_nickname,
																					"h-6 w-6",
																				)}
																			</span>
																		);
																	})}
																</div>
															</td>
															<td className="whitespace-nowrap px-3 py-2.5 text-[13px] text-zinc-500 dark:text-zinc-400">
																{exp.payed_on ?
																	formatAppDate(exp.payed_on, dateSystem)
																:	"—"}
															</td>
															<td className="py-2.5 pl-3 pr-4 text-right font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
																{money(exp.amount)}
															</td>
														</tr>
													);
												})
											}
										</tbody>
										<tfoot>
											<tr className="border-t border-zinc-200 font-medium dark:border-zinc-800">
												<td className="py-3 pl-4 pr-3 text-zinc-900 dark:text-zinc-100">
													Total
												</td>
												<td colSpan={3} />
												<td className="py-3 pl-3 pr-4 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
													{money(filteredExpenseTotal)}
												</td>
											</tr>
										</tfoot>
									</table>
								</div>

								{filteredExpenses.length > 0 && (
									<div className="flex flex-col items-center justify-between gap-3 border-t border-zinc-100 px-4 py-3 text-[13px] text-zinc-500 sm:flex-row dark:border-zinc-800 dark:text-zinc-400">
										<span className="tabular-nums">
											{expenseStartIndex + 1}–{expenseEndIndex} of{" "}
											{filteredExpenses.length} expenses
										</span>

										{totalExpensePages > 1 && (
											<div className="flex items-center gap-2">
												<Button
													variant="outline"
													size="sm"
													onClick={() =>
														setExpensePage((prev) => Math.max(prev - 1, 1))
													}
													disabled={safeExpensePage <= 1}>
													<ChevronLeft />
													Previous
												</Button>
												<span className="tabular-nums text-zinc-700 dark:text-zinc-300">
													Page {safeExpensePage} of {totalExpensePages}
												</span>
												<Button
													variant="outline"
													size="sm"
													onClick={() =>
														setExpensePage((prev) =>
															Math.min(prev + 1, totalExpensePages),
														)
													}
													disabled={safeExpensePage >= totalExpensePages}>
													Next
													<ChevronRight />
												</Button>
											</div>
										)}
									</div>
								)}
							</Card>
						</div>
					)}
				</Tabs>
			)}

			<ConnectSplitserModal
				isOpen={isModalOpen}
				onClose={() => setIsModalOpen(false)}
				onConnected={() => fetchData(true)}
				isConnected={isConnected}
				connectedEmail={accountEmail}
			/>
			<ConfirmDeleteModal
				isOpen={isDisconnectModalOpen}
				onClose={() => setIsDisconnectModalOpen(false)}
				onConfirm={handleDisconnect}
				isLoading={isDisconnecting}
				title="Disconnect Splitser?"
				description="This removes the connected Splitser account and its cached groups from Bachat."
			/>
		</div>
	);
}
