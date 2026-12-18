"use client";

import React from "react";
import { useBudget } from "@/lib/context/BudgetContext";
import { cn, maskCurrency } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
	Building2,
	Wallet,
	CreditCard,
	PiggyBank,
	Plus,
	Trash2,
	Pencil,
} from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { toast } from "@/components/ui/toast";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";

interface AccountsGridProps {
	onOpenAddAccount: () => void;
	onOpenTransfer: () => void;
	onEditAccount?: (account: any) => void;
}

export function AccountsGrid({
	onOpenAddAccount,
	onEditAccount,
}: AccountsGridProps) {
	const { accounts, deleteAccount, isAmountHidden, isLoading } = useBudget();
	const [pendingDeleteAccount, setPendingDeleteAccount] = React.useState<{
		id: string;
		name: string;
	} | null>(null);
	const [isDeleting, setIsDeleting] = React.useState(false);

	const handleConfirmDelete = async () => {
		if (!pendingDeleteAccount) return;
		setIsDeleting(true);
		try {
			await deleteAccount(pendingDeleteAccount.id);
			toast.add({
				title: "Account deleted",
				description: `${pendingDeleteAccount.name} has been removed.`,
				type: "success",
			});
			setPendingDeleteAccount(null);
		} catch (err: any) {
			toast.add({
				title: "Delete failed",
				description: err.message || "Could not delete account.",
				type: "error",
			});
		} finally {
			setIsDeleting(false);
		}
	};

	const getIcon = (iconName: string) => {
		switch (iconName) {
			case "Building2":
				return Building2;
			case "Wallet":
				return Wallet;
			case "CreditCard":
				return CreditCard;
			case "PiggyBank":
				return PiggyBank;
			default:
				return Building2;
		}
	};

	const typeLabel = (type: string) => {
		switch (type) {
			case "bank":
				return "Bank";
			case "digital_wallet":
				return "Digital wallet";
			case "cash":
				return "Cash";
			case "credit_card":
				return "Credit card";
			case "savings":
				return "Savings";
			default:
				return type.replace(/_/g, " ");
		}
	};

	const totalBalance = accounts.reduce(
		(sum, acc) => sum + (Number(acc.balance) || 0),
		0,
	);

	return (
		<div className="mt-6 space-y-6">
			{/* Total balance */}
			<div>
				<p className="text-[13px] text-zinc-500 dark:text-zinc-400">
					Total balance
				</p>
				{isLoading ?
					<div className="h-9 w-48 mt-1 bg-zinc-100 dark:bg-zinc-800 rounded animate-pulse" />
				:	<p
						className={cn(
							"text-3xl font-semibold tracking-tight tabular-nums mt-0.5",
							totalBalance < 0 ?
								"text-rose-600 dark:text-rose-400"
							:	"text-zinc-900 dark:text-white",
						)}>
						{maskCurrency(totalBalance, isAmountHidden)}
					</p>
				}
				{!isLoading && accounts.length > 0 && (
					<p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-1">
						{accounts.length} {accounts.length === 1 ? "account" : "accounts"}
					</p>
				)}
			</div>

			<div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
				{isLoading ?
					[...Array(3)].map((_, i) => (
						<Card key={i} size="sm" className="animate-pulse">
							<div className="flex items-center gap-3">
								<div className="h-10 w-10 bg-zinc-100 dark:bg-zinc-800 rounded-lg" />
								<div className="space-y-1.5">
									<div className="h-3.5 w-28 bg-zinc-100 dark:bg-zinc-800 rounded" />
									<div className="h-3 w-16 bg-zinc-100 dark:bg-zinc-800 rounded" />
								</div>
							</div>
							<div className="h-7 w-32 bg-zinc-100 dark:bg-zinc-800 rounded" />
							<div className="h-3 w-24 bg-zinc-100 dark:bg-zinc-800 rounded" />
						</Card>
					))
				: accounts.length === 0 ?
					<Card className="col-span-full">
						<EmptyState
							icon={CreditCard}
							title="No accounts yet"
							description="Add a bank, wallet or cash account to start tracking your balance."
							action={
								<Button size="sm" onClick={onOpenAddAccount}>
									<Plus /> Add account
								</Button>
							}
						/>
					</Card>
				:	accounts.map((acc) => {
						const IconComp = getIcon(acc.icon);
						const isNegative = acc.balance < 0;

						return (
							<Card key={acc.id} size="sm" className="justify-between">
								<div className="flex items-start gap-3">
									{acc.type === "bank" || acc.type === "digital_wallet" ?
										<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg overflow-hidden">
											<CompanyLogo
												name={acc.name}
												width={40}
												height={40}
												className="object-contain w-full h-full"
											/>
										</div>
									:	<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
											<IconComp className="h-5 w-5" />
										</div>
									}
									<div className="min-w-0 flex-1">
										<p className="text-sm font-medium text-zinc-900 dark:text-white truncate">
											{acc.name}
										</p>
										<p className="text-[13px] text-zinc-500 dark:text-zinc-400 truncate">
											{typeLabel(acc.type)}
											{acc.account_number ?
												<>
													{" · "}
													<span className="font-code">{acc.account_number}</span>
												</>
											:	null}
										</p>
									</div>
									<Badge variant="secondary">Manual</Badge>
								</div>

								<p
									className={cn(
										"text-2xl font-semibold tracking-tight tabular-nums",
										isNegative ?
											"text-rose-600 dark:text-rose-400"
										:	"text-zinc-900 dark:text-white",
									)}>
									{maskCurrency(acc.balance, isAmountHidden)}
								</p>

								<div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
									<p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
										Updated manually
									</p>

									<div className="flex items-center gap-0.5 shrink-0">
										<Button
											variant="ghost"
											size="icon-sm"
											title="Edit account"
											aria-label={`Edit ${acc.name}`}
											onClick={() => onEditAccount && onEditAccount(acc)}>
											<Pencil />
										</Button>

										<Button
											variant="ghost"
											size="icon-sm"
											title="Delete account"
											aria-label={`Delete ${acc.name}`}
											onClick={() =>
												setPendingDeleteAccount({ id: acc.id, name: acc.name })
											}
											className="hover:text-rose-600 dark:hover:text-rose-400">
											<Trash2 />
										</Button>
									</div>
								</div>
							</Card>
						);
					})
				}
			</div>

			<ConfirmDeleteModal
				isOpen={!!pendingDeleteAccount}
				onClose={() => setPendingDeleteAccount(null)}
				onConfirm={handleConfirmDelete}
				title="Delete account?"
				description={`"${pendingDeleteAccount?.name}" will be removed. Transactions linked to this account will be affected.`}
				isLoading={isDeleting}
			/>
		</div>
	);
}
