"use client";

import React, { useState, Suspense } from "react";
import { PageLayout } from "@/components/PageLayout";
import { PageHeader } from "@/components/ui/page-header";
import { FinancialSummaryCard } from "@/components/FinancialSummaryCard";
import {
	MonthlyTrendsChart,
	SpendingDistributionChart,
} from "@/components/ExpenseCharts";
import { RecentTransactionsList } from "@/components/RecentTransactionsList";
import { AccountsSummaryCard } from "@/components/AccountsSummaryCard";
import { UpcomingBillsSummary } from "@/components/UpcomingBillsSummary";
import { SharesSummaryCard } from "@/components/SharesSummaryCard";
import { AddAccountModal } from "@/components/AddAccountModal";
import { AddTransactionModal } from "@/components/AddTransactionModal";
import { MonthSelector } from "@/components/MonthSelector";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

function TransactionsSkeleton() {
	return (
		<div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4" aria-busy="true" aria-label="Loading recent transactions">
			<div className="h-4 w-40 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
			{Array.from({ length: 5 }).map((_, i) => (
				<div key={i} className="flex items-center gap-3">
					<div className="h-8 w-8 rounded-full bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
					<div className="flex-1 space-y-1.5">
						<div className="h-3 w-1/2 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
						<div className="h-2.5 w-1/3 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
					</div>
					<div className="h-3 w-16 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
				</div>
			))}
		</div>
	);
}

export default function HomePage() {
	const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);
	const [isAddTransactionOpen, setIsAddTransactionOpen] = useState(false);

	return (
		<PageLayout
			className="space-y-6"
			onOpenAddTransaction={() => setIsAddTransactionOpen(true)}
			onOpenAddAccount={() => setIsAddAccountOpen(true)}>
			<PageHeader
				title="Dashboard"
				description="Where your money stands this month, and where it went"
				actions={
					<div className="flex flex-wrap items-center gap-2">
						<MonthSelector />
						<Button onClick={() => setIsAddTransactionOpen(true)}>
							<Plus /> Add transaction
						</Button>
					</div>
				}
			/>

			{/* 1. Key numbers: balance first, then this month's income, spending and savings */}
			<FinancialSummaryCard />

			{/* 2. Trends: cash flow over time (wide) + where this month's money went */}
			<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
				<div className="lg:col-span-7 flex flex-col">
					<MonthlyTrendsChart />
				</div>
				<div className="lg:col-span-5 flex flex-col">
					<SpendingDistributionChart />
				</div>
			</div>

			{/* 3. Detail: recent activity (wide) + accounts, upcoming bills and investments */}
			<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
				<div className="lg:col-span-7 space-y-6">
					<Suspense fallback={<TransactionsSkeleton />}>
						<RecentTransactionsList limit={8} showFilters={false} />
					</Suspense>
				</div>
				<div className="lg:col-span-5 space-y-6">
					<AccountsSummaryCard />
					<UpcomingBillsSummary />
					<SharesSummaryCard />
				</div>
			</div>

			<AddAccountModal
				isOpen={isAddAccountOpen}
				onClose={() => setIsAddAccountOpen(false)}
			/>
			<AddTransactionModal
				isOpen={isAddTransactionOpen}
				onClose={() => setIsAddTransactionOpen(false)}
			/>
		</PageLayout>
	);
}
