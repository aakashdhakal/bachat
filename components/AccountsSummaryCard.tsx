"use client";

import React from "react";
import { useBudget } from "@/lib/context/BudgetContext";
import {
	Card,
	CardTitle,
	CardDescription,
	CardContent,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CompanyLogo } from "@/components/CompanyLogo";
import { maskCurrency, formatTimeAgo } from "@/lib/utils";
import { Wallet, ChevronRight } from "lucide-react";
import Link from "next/link";

export function AccountsSummaryCard() {
	const { accounts, isAmountHidden, isLoading } = useBudget();

	const getAccountSubtitle = (acc: any) => {
		if (acc.account_number && acc.account_number.trim()) {
			return acc.account_number.trim();
		}
		switch (acc.type) {
			case "bank":
				return "Bank account";
			case "digital_wallet":
				return "Digital wallet";
			case "cash":
				return "Cash";
			case "savings":
				return "Savings account";
			case "credit_card":
				return "Credit card";
			default:
				return "Account";
		}
	};

	return (
		<Card className="gap-3">
			<div className="flex items-start justify-between gap-2">
				<div>
					<CardTitle>Accounts</CardTitle>
					<CardDescription>
						{accounts.length} {accounts.length === 1 ? "account" : "accounts"}
					</CardDescription>
				</div>
				<Link
					href="/accounts"
					className="text-[13px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 inline-flex items-center gap-0.5">
					View all
					<ChevronRight className="w-4 h-4" aria-hidden />
				</Link>
			</div>

			<CardContent>
				{isLoading ?
					<div className="divide-y divide-zinc-100 dark:divide-zinc-800">
						{[...Array(3)].map((_, i) => (
							<div key={i} className="flex items-center justify-between py-2.5 animate-pulse">
								<div className="flex items-center gap-3">
									<div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
									<div className="space-y-1.5">
										<div className="w-24 h-3 bg-zinc-100 dark:bg-zinc-800 rounded" />
										<div className="w-16 h-3 bg-zinc-100 dark:bg-zinc-800 rounded" />
									</div>
								</div>
								<div className="w-20 h-4 bg-zinc-100 dark:bg-zinc-800 rounded" />
							</div>
						))}
					</div>
				: accounts.length === 0 ?
					<EmptyState
						icon={Wallet}
						title="No accounts yet"
						description="Add a bank, wallet or cash account."
						className="py-6"
						action={
							<Link
								href="/accounts"
								className={buttonVariants({ variant: "outline", size: "sm" })}>
								Add account
							</Link>
						}
					/>
				:	<div className="-mx-2">
						<ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
							{accounts.slice(0, 4).map((acc) => {
								const syncedAgo = formatTimeAgo(acc.lastSyncedAt);
								return (
									<li key={acc.id}>
										<Link
											href="/accounts"
											className="flex items-center justify-between gap-3 px-2 py-2.5 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
											<div className="flex items-center gap-3 min-w-0">
												<div className="w-8 h-8 flex items-center justify-center shrink-0 rounded-lg overflow-hidden">
													<CompanyLogo
														name={acc.name}
														width={32}
														height={32}
														className="object-contain w-full h-full"
													/>
												</div>
												<div className="min-w-0">
													<p className="text-sm font-medium text-zinc-900 dark:text-white truncate">
														{acc.name}
													</p>
													<p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
														{acc.account_number && acc.account_number.trim() ?
															<span className="font-code">{getAccountSubtitle(acc)}</span>
														:	getAccountSubtitle(acc)}
														{syncedAgo && (
															<span title="Last synced"> · Synced {syncedAgo}</span>
														)}
													</p>
												</div>
											</div>
											<span
												className={`text-sm font-semibold tabular-nums shrink-0 ${acc.balance < 0 ? "text-rose-600 dark:text-rose-400" : "text-zinc-900 dark:text-white"}`}>
												{maskCurrency(acc.balance, isAmountHidden)}
											</span>
										</Link>
									</li>
								);
							})}
						</ul>

						{accounts.length > 4 && (
							<Link
								href="/accounts"
								className="mt-1 mx-2 text-[13px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-0.5">
								{accounts.length - 4} more{" "}
								{accounts.length - 4 > 1 ? "accounts" : "account"}
								<ChevronRight className="w-4 h-4" aria-hidden />
							</Link>
						)}
					</div>
				}
			</CardContent>
		</Card>
	);
}
