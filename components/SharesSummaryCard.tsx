"use client";

import React, { useEffect, useMemo } from "react";
import { useBudget } from "@/lib/context/BudgetContext";
import {
	Card,
	CardHeader,
	CardTitle,
	CardContent,
} from "@/components/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { maskCurrency } from "@/lib/utils";
import {
	TrendingUp,
	TrendingDown,
	ChevronRight,
	RefreshCw,
	LineChart,
} from "lucide-react";
import Link from "next/link";
import { toast } from "@/components/ui/toast";

export function SharesSummaryCard() {
	const {
		meroShareAccounts,
		activeMeroShareAccountId,
		setActiveMeroShareAccountId,
		meroShareSettings,
		meroShareData,
		loadingMeroShare,
		fetchMeroShareData,
		isAmountHidden,
		isLoading,
	} = useBudget();

	useEffect(() => {
		if (meroShareAccounts.length > 0) {
			if (!activeMeroShareAccountId || activeMeroShareAccountId === "all") {
				setActiveMeroShareAccountId(meroShareAccounts[0].id);
			}
			if (!meroShareData) {
				fetchMeroShareData(
					activeMeroShareAccountId || meroShareAccounts[0]?.id,
					false,
				);
			}
		}
	}, [
		meroShareAccounts,
		activeMeroShareAccountId,
		meroShareData,
		fetchMeroShareData,
		setActiveMeroShareAccountId,
	]);

	const selectedAccountId =
		activeMeroShareAccountId && activeMeroShareAccountId !== "all" ?
			activeMeroShareAccountId
		:	meroShareAccounts[0]?.id || "";

	const currentActiveAccount = useMemo(() => {
		if (!selectedAccountId) return null;
		return meroShareAccounts.find((a) => a.id === selectedAccountId) || null;
	}, [meroShareAccounts, selectedAccountId]);

	const totalValue = Number(
		meroShareData?.totalValueAsOfLastTransactionPrice || 0,
	);
	const prevCloseValue = Number(
		meroShareData?.totalValueAsOfPreviousClosingPrice || 0,
	);
	const dayDifference = totalValue - prevCloseValue;
	const dayPercent =
		prevCloseValue > 0 ? (dayDifference / prevCloseValue) * 100 : 0;
	const isPositiveDay = dayDifference >= 0;
	const scripCount = (meroShareData?.meroShareMyPortfolio || []).length;
	const hasAccounts =
		meroShareAccounts.length > 0 || Boolean(meroShareSettings);

	const refresh = async () => {
		toast.add({
			title: "Refreshing MeroShare",
			description: "Fetching live stock portfolio & prices...",
			type: "info",
		});
		const res = await fetchMeroShareData(selectedAccountId || true, true);
		if (res?.success) {
			toast.add({
				title: "Portfolio refreshed",
				description: "MeroShare Demat holdings are up to date.",
				type: "success",
			});
		} else {
			toast.add({
				title: "Refresh failed",
				description:
					res?.error || "Could not fetch live MeroShare portfolio.",
				type: "error",
			});
		}
	};

	return (
		<Card className="justify-between">
			<CardHeader>
				<div className="flex items-center justify-between gap-2 flex-wrap">
					<div className="flex items-center gap-2 min-w-0">
						<CardTitle>Share portfolio</CardTitle>
						{meroShareAccounts.length > 1 && (
							<Select
								value={selectedAccountId}
								onValueChange={(val) => {
									if (val) {
										setActiveMeroShareAccountId(val);
										fetchMeroShareData(val, false);
									}
								}}>
								<SelectTrigger
									className="h-8 min-w-[130px] max-w-[170px] text-xs px-2"
									aria-label="Demat account">
									<SelectValue>
										{currentActiveAccount?.accountName || "Select Demat"}
									</SelectValue>
								</SelectTrigger>
								<SelectContent className="max-h-[250px]">
									{meroShareAccounts.map((acc) => (
										<SelectItem key={acc.id} value={acc.id} className="text-sm">
											<div className="flex items-center justify-between gap-3 w-full">
												<span className="font-medium">{acc.accountName}</span>
												{acc.totalValue ?
													<span className="text-xs text-zinc-500 tabular-nums">
														{isAmountHidden ?
															"Rs. XXXXX"
														:	`Rs. ${(acc.totalValue / 1000).toFixed(0)}k`}
													</span>
												:	null}
											</div>
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						)}
					</div>

					<div className="flex items-center gap-1">
						{hasAccounts && (
							<Button
								variant="ghost"
								size="icon-sm"
								onClick={refresh}
								disabled={loadingMeroShare}
								aria-label="Refresh portfolio"
								title="Refresh portfolio">
								<RefreshCw className={loadingMeroShare ? "animate-spin" : ""} />
							</Button>
						)}

						<Link
							href="/portfolio"
							className="inline-flex items-center gap-0.5 text-[13px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4">
							{hasAccounts ? "Manage" : "Connect"}
							<ChevronRight className="w-4 h-4" aria-hidden />
						</Link>
					</div>
				</div>
			</CardHeader>

			<CardContent>
				{isLoading || (loadingMeroShare && !meroShareData) ?
					<div className="space-y-2 animate-pulse">
						<div className="w-24 h-3 bg-zinc-100 dark:bg-zinc-800 rounded" />
						<div className="w-36 h-7 bg-zinc-100 dark:bg-zinc-800 rounded" />
					</div>
				: !hasAccounts ?
					<div className="flex items-center gap-3">
						<LineChart className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden />
						<div className="min-w-0">
							<p className="text-sm font-medium text-zinc-900 dark:text-white">
								MeroShare not connected
							</p>
							<p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5">
								Link your Demat account to track your shares.
							</p>
						</div>
					</div>
				:	<div className="space-y-3">
						<div className="flex items-end justify-between gap-3 flex-wrap">
							<div>
								<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
									Total value
								</p>
								<p className="text-2xl font-semibold tabular-nums text-zinc-900 dark:text-white mt-1">
									{maskCurrency(totalValue, isAmountHidden)}
								</p>
							</div>

							<div className="text-right">
								{dayDifference === 0 ?
									<span className="text-[13px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
										No change today
									</span>
								:	<span
										className={`inline-flex items-center gap-1 text-[13px] font-medium tabular-nums ${
											isPositiveDay ?
												"text-emerald-600 dark:text-emerald-400"
											:	"text-rose-600 dark:text-rose-400"
										}`}>
										{isPositiveDay ?
											<TrendingUp className="w-3.5 h-3.5" aria-hidden />
										:	<TrendingDown className="w-3.5 h-3.5" aria-hidden />}
										{isPositiveDay ? "+" : "−"}
										{isAmountHidden ?
											"XXXXX"
										:	`Rs. ${Math.abs(dayDifference).toLocaleString()}`}{" "}
										({isPositiveDay ? "+" : "−"}
										{Math.abs(dayPercent).toFixed(2)}%)
									</span>
								}
								<p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
									Prev. close {maskCurrency(prevCloseValue, isAmountHidden)}
								</p>
							</div>
						</div>

						<div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
							<span className="tabular-nums">
								{scripCount} {scripCount === 1 ? "holding" : "holdings"}
							</span>
							<span>
								{meroShareAccounts.length}{" "}
								{meroShareAccounts.length === 1 ? "Demat" : "Demats"} linked
							</span>
						</div>
					</div>
				}
			</CardContent>
		</Card>
	);
}
