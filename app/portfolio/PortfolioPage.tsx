"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useBudget } from "@/lib/context/BudgetContext";
import { PageLayout } from "@/components/PageLayout";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	LineChart,
	RefreshCw,
	TrendingUp,
	TrendingDown,
	AlertCircle,
	Settings2,
	Search,
	ArrowUpDown,
	Layers,
	Plus,
	Trash2,
} from "lucide-react";
import { MERO_SHARE_CAPITALS } from "@/lib/constants/meroShareCapitals";
import Image from "next/image";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
} from "@/components/ui/dialog";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/ui/section-header";
import { MeroShareAccount } from "@/lib/types/budget";

export default function PortfolioPage() {
	const {
		meroShareAccounts,
		activeMeroShareAccountId,
		setActiveMeroShareAccountId,
		addMeroShareAccount,
		updateMeroShareAccount,
		deleteMeroShareAccount,
		meroShareData,
		loadingMeroShare,
		meroShareError,
		fetchMeroShareData,
		isAmountHidden,
	} = useBudget();

	// Modal State
	const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
	const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
	const [accountName, setAccountName] = useState("My Demat");
	const [dpId, setDpId] = useState<number>(174);
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [crn, setCrn] = useState("");
	const [pin, setPin] = useState("");
	const [isVerifying, setIsVerifying] = useState(false);
	const [verifyError, setVerifyError] = useState("");

	// Table filtering & sorting
	const [searchQuery, setSearchQuery] = useState("");
	const [sortBy, setSortBy] = useState<"value" | "qty" | "ltp" | "change">(
		"value",
	);
	const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

	// Lazy-load MeroShare data on mount if accounts exist & ensure active account is set
	useEffect(() => {
		if (meroShareAccounts.length > 0) {
			if (!activeMeroShareAccountId || activeMeroShareAccountId === "all") {
				setActiveMeroShareAccountId(meroShareAccounts[0].id);
			}
			if (!meroShareData) {
				fetchMeroShareData(meroShareAccounts[0]?.id, false);
			}
		}
	}, [
		meroShareAccounts,
		activeMeroShareAccountId,
		meroShareData,
		fetchMeroShareData,
		setActiveMeroShareAccountId,
	]);

	const openAddModal = () => {
		setEditingAccountId(null);
		setAccountName(`Demat ${meroShareAccounts.length + 1}`);
		setDpId(174);
		setUsername("");
		setPassword("");
		setCrn("");
		setPin("");
		setVerifyError("");
		setIsAccountModalOpen(true);
	};

	const openEditModal = (acc: MeroShareAccount) => {
		setEditingAccountId(acc.id);
		setAccountName(acc.accountName || "My Demat");
		setDpId(acc.dpId);
		setUsername(acc.username);
		setPassword(acc.password || "");
		setCrn(acc.crn || "");
		setPin(acc.pin || "");
		setVerifyError("");
		setIsAccountModalOpen(true);
	};

	const handleSaveAccount = async () => {
		if (!username || !password) {
			setVerifyError("Please enter both username and password.");
			return;
		}

		setIsVerifying(true);
		setVerifyError("");

		try {
			const selectedDp = MERO_SHARE_CAPITALS.find((c) => c.id === dpId);
			const dpName = selectedDp?.name || "";

			const res = await fetch("/api/v1/meroshare", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					id: editingAccountId || undefined,
					accountName: accountName.trim() || "My Demat",
					dpId,
					dpName,
					username: username.trim(),
					password: password.trim(),
					crn: crn.trim() || undefined,
					pin: pin.trim() || undefined,
					save: true,
				}),
			});

			const data = await res.json();
			if (!res.ok) {
				throw new Error(data.error || "Failed to connect to MeroShare");
			}

			if (data.account) {
				const savedAcc = data.account;
				const targetAccId = savedAcc.id;

				if (editingAccountId) {
					await updateMeroShareAccount(editingAccountId, savedAcc);
				} else {
					await addMeroShareAccount(savedAcc);
				}

				setActiveMeroShareAccountId(targetAccId);
				setIsAccountModalOpen(false);

				toast.add({
					title: editingAccountId ? "Account updated" : "MeroShare connected",
					description: `Successfully linked ${accountName.trim() || "Demat Account"}.`,
					type: "success",
				});

				fetchMeroShareData(targetAccId, true);
			} else {
				setIsAccountModalOpen(false);
			}
		} catch (err: any) {
			setVerifyError(err.message);
			toast.add({
				title: "Connection failed",
				description: err.message || "Could not connect to MeroShare.",
				type: "error",
			});
		} finally {
			setIsVerifying(false);
		}
	};

	const handleDeleteAccount = async (id: string, name: string) => {
		try {
			await deleteMeroShareAccount(id);
			toast.add({
				title: "Account removed",
				description: `${name} has been removed from MeroShare accounts.`,
				type: "info",
			});
			setIsAccountModalOpen(false);
		} catch (err: any) {
			toast.add({
				title: "Delete failed",
				description: err.message || "Could not remove MeroShare account.",
				type: "error",
			});
		}
	};

	// Filter and sort holdings
	const filteredHoldings = useMemo(() => {
		const list = meroShareData?.meroShareMyPortfolio || [];
		const q = searchQuery.toLowerCase().trim();

		let filtered = list.filter((stock: any) => {
			if (!q) return true;
			const script = (stock.script || "").toLowerCase();
			const desc = (stock.scriptDesc || "").toLowerCase();
			return script.includes(q) || desc.includes(q);
		});

		return filtered.sort((a: any, b: any) => {
			let valA = 0;
			let valB = 0;

			if (sortBy === "value") {
				valA = Number(a.valueAsOfLastTransactionPrice || 0);
				valB = Number(b.valueAsOfLastTransactionPrice || 0);
			} else if (sortBy === "qty") {
				valA = Number(a.currentBalance || 0);
				valB = Number(b.currentBalance || 0);
			} else if (sortBy === "ltp") {
				valA = Number(a.lastTransactionPrice || 0);
				valB = Number(b.lastTransactionPrice || 0);
			} else if (sortBy === "change") {
				valA =
					Number(a.lastTransactionPrice || 0) -
					Number(a.previousClosingPrice || 0);
				valB =
					Number(b.lastTransactionPrice || 0) -
					Number(b.previousClosingPrice || 0);
			}

			return sortOrder === "desc" ? valB - valA : valA - valB;
		});
	}, [meroShareData, searchQuery, sortBy, sortOrder]);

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

	const selectedAccountId =
		activeMeroShareAccountId && activeMeroShareAccountId !== "all" ?
			activeMeroShareAccountId
		:	meroShareAccounts[0]?.id || "";

	const currentActiveAccount = useMemo(() => {
		if (!selectedAccountId) return null;
		return meroShareAccounts.find((a) => a.id === selectedAccountId) || null;
	}, [meroShareAccounts, selectedAccountId]);

	const showDematColumn =
		meroShareAccounts.length > 1 && !currentActiveAccount;
	const formatRs = (value: number) =>
		isAmountHidden ?
			"Rs. XXXXX"
		:	`Rs. ${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	const handleRefresh = async () => {
		toast.add({
			title: "Refreshing MeroShare",
			description: "Fetching live stock portfolio & prices...",
			type: "info",
		});
		const res = await fetchMeroShareData(
			activeMeroShareAccountId || undefined,
			true,
		);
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
		<PageLayout className="space-y-6">
			<PageHeader
				title="Share portfolio"
				description="Demat holdings synced from CDSC MeroShare"
				actions={
					meroShareAccounts.length > 0 ?
						<>
							<Button
								variant="outline"
								onClick={handleRefresh}
								disabled={loadingMeroShare}>
								<RefreshCw className={loadingMeroShare ? "animate-spin" : ""} />
								{loadingMeroShare ? "Refreshing…" : "Refresh"}
							</Button>
							<Button onClick={openAddModal}>
								<Plus /> Add account
							</Button>
						</>
					:	null
				}
			/>

			{meroShareAccounts.length > 0 && (
				<div className="flex items-center gap-2 flex-wrap">
					<Select
						value={selectedAccountId}
						onValueChange={(val) => {
							if (val) setActiveMeroShareAccountId(val);
						}}>
						<SelectTrigger className="h-9 min-w-[200px]" aria-label="Demat account">
							<SelectValue>
								{currentActiveAccount?.accountName || "Select account"}
							</SelectValue>
						</SelectTrigger>
						<SelectContent className="max-h-[300px]">
							{meroShareAccounts.map((acc) => (
								<SelectItem key={acc.id} value={acc.id}>
									{acc.accountName}
								</SelectItem>
							))}
						</SelectContent>
					</Select>

					{currentActiveAccount && (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={() => openEditModal(currentActiveAccount)}
							title="Edit Demat settings">
							<Settings2 />
							Edit account
						</Button>
					)}
				</div>
			)}

			{meroShareAccounts.length === 0 ?
				<Card className="p-0">
					<EmptyState
						icon={LineChart}
						title="Connect MeroShare"
						description="Link one or more CDSC MeroShare accounts to track your NEPSE holdings, quantities and live value."
						action={
							<Button onClick={openAddModal}>
								<Plus /> Connect MeroShare
							</Button>
						}
					/>
				</Card>
			:	<div className="space-y-6">
					{(
						!loadingMeroShare &&
						meroShareError &&
						!meroShareError.toLowerCase().includes("not configured")
					) ?
						<div
							role="alert"
							className="flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 dark:border-rose-900/60 dark:bg-rose-500/10">
							<div className="flex items-start gap-3 min-w-0">
								<AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden />
								<div className="min-w-0">
									<p className="text-sm font-medium text-rose-800 dark:text-rose-300">
										Couldn&apos;t sync MeroShare
									</p>
									<p className="text-[13px] text-rose-700 dark:text-rose-400 mt-0.5">
										{meroShareError}
									</p>
								</div>
							</div>
							<Button
								variant="outline"
								size="sm"
								onClick={() =>
									fetchMeroShareData(
										activeMeroShareAccountId || undefined,
										true,
									)
								}>
								Retry
							</Button>
						</div>
					:	null}

					{loadingMeroShare && !meroShareData ?
						<div className="space-y-4" aria-busy="true" aria-label="Loading portfolio">
							<div className="h-28 rounded-xl bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
							<div className="h-64 rounded-xl bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
						</div>
					: meroShareData ?
						<>
							{/* Summary */}
							<Card className="p-0 gap-0">
								<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-zinc-100 dark:divide-zinc-800">
									<div className="p-5">
										<div className="flex items-center justify-between gap-2">
											<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
												{currentActiveAccount ?
													`${currentActiveAccount.accountName} value`
												:	"Combined value"}
											</p>
											{meroShareAccounts.length > 1 && !currentActiveAccount && (
												<Badge variant="secondary">
													{meroShareAccounts.length} Demats
												</Badge>
											)}
										</div>
										<p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-white">
											{formatRs(totalValue)}
										</p>
										<p
											className={`mt-1 inline-flex items-center gap-1 text-[13px] font-medium tabular-nums ${
												isPositiveDay ?
													"text-emerald-600 dark:text-emerald-400"
												:	"text-rose-600 dark:text-rose-400"
											}`}>
											{isPositiveDay ?
												<TrendingUp className="h-3.5 w-3.5" aria-hidden />
											:	<TrendingDown className="h-3.5 w-3.5" aria-hidden />}
											{isAmountHidden ?
												`${isPositiveDay ? "+" : "−"}Rs. XXXXX`
											:	`${isPositiveDay ? "+" : "−"}${Math.abs(dayDifference).toLocaleString()} (${isPositiveDay ? "+" : "−"}${Math.abs(dayPercent).toFixed(2)}%)`
											}
											<span className="font-normal text-zinc-500 dark:text-zinc-400">
												today
											</span>
										</p>
									</div>

									<div className="p-5">
										<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
											Previous close
										</p>
										<p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-white">
											{formatRs(prevCloseValue)}
										</p>
										<p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
											Value at last session close
										</p>
									</div>

									<div className="p-5">
										<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
											Holdings
										</p>
										<p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-white">
											{isAmountHidden ?
												"XXXXX"
											:	meroShareData.totalItems || filteredHoldings.length}
										</p>
										<p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
											NEPSE scrips
										</p>
									</div>

									<div className="p-5 min-w-0">
										<p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
											{currentActiveAccount ? "Demat account" : "Linked accounts"}
										</p>
										<p className="mt-1 text-base font-semibold text-zinc-900 dark:text-white truncate">
											{currentActiveAccount ?
												currentActiveAccount.accountName
											:	`${meroShareAccounts.length} Demat account${meroShareAccounts.length === 1 ? "" : "s"}`
											}
										</p>
										<p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400 truncate">
											BOID{" "}
											<span className="font-code text-zinc-700 dark:text-zinc-300">
												{isAmountHidden ?
													"XXXXX"
												:	currentActiveAccount?.demat ||
													meroShareData.demat ||
													"Combined"
												}
											</span>
										</p>
									</div>
								</div>
							</Card>

							{/* Holdings */}
							<section className="space-y-3">
								<SectionHeader title="Holdings" />
								<div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
									<div className="relative flex-1 max-w-sm">
										<Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" aria-hidden />
										<Input
											placeholder="Search scrips, e.g. NABIL"
											value={searchQuery}
											onChange={(e) => setSearchQuery(e.target.value)}
											className="pl-9 h-9"
											aria-label="Search holdings"
										/>
									</div>

									<div className="flex items-center gap-2">
										<Select
											value={sortBy}
											onValueChange={(val: any) => setSortBy(val)}>
											<SelectTrigger className="h-9 w-[160px]" aria-label="Sort by">
												<SelectValue placeholder="Sort by" />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="value">Sort by value</SelectItem>
												<SelectItem value="qty">Sort by units</SelectItem>
												<SelectItem value="ltp">Sort by LTP</SelectItem>
												<SelectItem value="change">Sort by day change</SelectItem>
											</SelectContent>
										</Select>

										<Button
											variant="outline"
											size="icon-sm"
											onClick={() =>
												setSortOrder((prev) =>
													prev === "desc" ? "asc" : "desc",
												)
											}
											aria-label={sortOrder === "desc" ? "Sorted descending" : "Sorted ascending"}
											title={sortOrder === "desc" ? "Descending" : "Ascending"}>
											<ArrowUpDown />
										</Button>
									</div>
								</div>

								<Card className="p-0 gap-0 overflow-hidden">
									<div className="overflow-x-auto">
										<table className="w-full min-w-[640px] text-sm text-left">
											<thead className="border-b border-zinc-100 dark:border-zinc-800">
												<tr className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
													<th className="px-4 py-3 font-medium">Scrip</th>
													{showDematColumn && (
														<th className="px-4 py-3 font-medium">Demat</th>
													)}
													<th className="px-4 py-3 font-medium text-right">Units</th>
													<th className="px-4 py-3 font-medium text-right">LTP</th>
													<th className="px-4 py-3 font-medium text-right">Prev. close</th>
													<th className="px-4 py-3 font-medium text-right">Day change</th>
													<th className="px-4 py-3 font-medium text-right">Value</th>
												</tr>
											</thead>
											<tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
												{filteredHoldings.length === 0 ?
													<tr>
														<td colSpan={showDematColumn ? 7 : 6}>
															{searchQuery ?
																<EmptyState
																	icon={Search}
																	title="No results"
																	description={`No scrips match “${searchQuery}”.`}
																	action={
																		<Button
																			variant="outline"
																			size="sm"
																			onClick={() => setSearchQuery("")}>
																			Clear search
																		</Button>
																	}
																/>
															:	<EmptyState
																	icon={Layers}
																	title="No holdings yet"
																	description="Shares in this Demat account will show up here."
																/>
															}
														</td>
													</tr>
												:	filteredHoldings.map((stock: any, i: number) => {
														const ltp = Number(stock.lastTransactionPrice || 0);
														const prevClose = Number(
															stock.previousClosingPrice || 0,
														);
														const diff = ltp - prevClose;
														const isUp = diff >= 0;
														const value = Number(
															stock.valueAsOfLastTransactionPrice || 0,
														);
														const pct = prevClose > 0 ? (diff / prevClose) * 100 : 0;

														return (
															<tr
																key={i}
																className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
																<td className="px-4 py-2.5">
																	<div className="font-medium text-zinc-900 dark:text-white">
																		{stock.script}
																	</div>
																	<div className="text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-[260px]">
																		{stock.scriptDesc}
																	</div>
																</td>
																{showDematColumn && (
																	<td className="px-4 py-2.5">
																		<div className="flex flex-wrap gap-1">
																			{(
																				stock.accounts || [
																					stock.accountName || "Demat",
																				]
																			).map((accName: string, idx: number) => (
																				<Badge key={idx} variant="secondary">
																					{accName}
																				</Badge>
																			))}
																		</div>
																	</td>
																)}
																<td className="px-4 py-2.5 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
																	{isAmountHidden ?
																		"XXXXX"
																	:	Number(stock.currentBalance).toLocaleString()}
																</td>
																<td className="px-4 py-2.5 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
																	{isAmountHidden ?
																		"XXXXX"
																	:	ltp.toLocaleString(undefined, {
																			minimumFractionDigits: 2,
																		})
																	}
																</td>
																<td className="px-4 py-2.5 text-right tabular-nums text-zinc-500 dark:text-zinc-400">
																	{isAmountHidden ?
																		"XXXXX"
																	:	prevClose.toLocaleString(undefined, {
																			minimumFractionDigits: 2,
																		})
																	}
																</td>
																<td className="px-4 py-2.5 text-right tabular-nums">
																	{isAmountHidden ?
																		<span className="text-zinc-400">XXXXX</span>
																	:	<span
																			className={
																				diff === 0 ? "text-zinc-500 dark:text-zinc-400"
																				: isUp ? "text-emerald-600 dark:text-emerald-400"
																				: "text-rose-600 dark:text-rose-400"
																			}>
																			{diff > 0 ? "+" : diff < 0 ? "−" : ""}
																			{Math.abs(diff).toFixed(2)}
																			<span className="ml-1 text-xs">
																				({diff > 0 ? "+" : diff < 0 ? "−" : ""}
																				{Math.abs(pct).toFixed(2)}%)
																			</span>
																		</span>
																	}
																</td>
																<td className="px-4 py-2.5 text-right font-medium tabular-nums text-zinc-900 dark:text-white">
																	{formatRs(value)}
																</td>
															</tr>
														);
													})
												}
											</tbody>
										</table>
									</div>
								</Card>
							</section>
						</>
					:	null}
				</div>
			}

			{/* Add / Edit MeroShare Account Modal */}
			<Dialog open={isAccountModalOpen} onOpenChange={setIsAccountModalOpen}>
				<DialogContent className="sm:max-w-[460px]">
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2.5">
							<Image
								src="/logos/meroshare.png"
								alt=""
								width={20}
								height={20}
								className="rounded-full object-contain"
								unoptimized
							/>
							{editingAccountId ? "Edit Demat account" : "Connect MeroShare"}
						</DialogTitle>
						<DialogDescription>
							Enter your CDSC MeroShare login to sync your Demat holdings.
						</DialogDescription>
					</DialogHeader>

					<form
						onSubmit={(e) => {
							e.preventDefault();
							handleSaveAccount();
						}}
						className="space-y-4">
						<div className="space-y-1.5">
							<Label htmlFor="ms-account-name">Account name</Label>
							<Input
								id="ms-account-name"
								value={accountName}
								onChange={(e) => setAccountName(e.target.value)}
								placeholder="e.g. My Demat, Family Demat"
								required
							/>
						</div>

						<div className="space-y-1.5">
							<Label>Depository participant</Label>
							<Select
								value={dpId.toString()}
								onValueChange={(val) => setDpId(Number(val))}>
								<SelectTrigger className="w-full" aria-label="Depository participant">
									<SelectValue placeholder="Select your DP">
										{MERO_SHARE_CAPITALS.find((dp) => dp.id === dpId)?.name ||
											"Select your DP"}
									</SelectValue>
								</SelectTrigger>
								<SelectContent className="max-h-60">
									{MERO_SHARE_CAPITALS.map((dp) => (
										<SelectItem key={dp.id} value={dp.id.toString()}>
											{dp.name}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="ms-username">Username (client ID)</Label>
							<Input
								id="ms-username"
								value={username}
								onChange={(e) => setUsername(e.target.value)}
								placeholder="MeroShare username"
								autoComplete="username"
								required
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="ms-password">Password</Label>
							<Input
								id="ms-password"
								type="password"
								value={password}
								onChange={(e) => setPassword(e.target.value)}
								placeholder="••••••••"
								autoComplete="current-password"
								required
							/>
						</div>

						<div className="grid grid-cols-2 gap-3">
							<div className="space-y-1.5">
								<Label htmlFor="ms-crn">
									CRN <span className="font-normal text-zinc-500">(optional)</span>
								</Label>
								<Input
									id="ms-crn"
									value={crn}
									onChange={(e) => setCrn(e.target.value)}
									placeholder="e.g. 12345678"
								/>
							</div>
							<div className="space-y-1.5">
								<Label htmlFor="ms-pin">
									Transaction PIN <span className="font-normal text-zinc-500">(optional)</span>
								</Label>
								<Input
									id="ms-pin"
									type="password"
									maxLength={4}
									value={pin}
									onChange={(e) => setPin(e.target.value)}
									placeholder="4 digits"
								/>
							</div>
						</div>

						{verifyError && (
							<div role="alert" className="flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-[13px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
								<AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden />
								<p>{verifyError}</p>
							</div>
						)}

						<div className="flex items-center justify-between gap-2 pt-2">
							{editingAccountId ?
								<Button
									type="button"
									variant="ghost"
									onClick={() =>
										handleDeleteAccount(editingAccountId, accountName)
									}
									className="text-rose-600 hover:text-rose-700 dark:text-rose-400"
									title="Remove MeroShare account">
									<Trash2 /> Remove
								</Button>
							:	<span />}
							<Button type="submit" disabled={isVerifying}>
								{isVerifying ?
									<>
										<RefreshCw className="animate-spin" /> Connecting…
									</>
								: editingAccountId ?
									"Save changes"
								:	"Connect account"}
							</Button>
						</div>
					</form>
				</DialogContent>
			</Dialog>
		</PageLayout>
	);
}
