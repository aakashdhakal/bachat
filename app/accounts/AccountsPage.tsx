"use client";

import React, { useState } from "react";
import { PageLayout } from "@/components/PageLayout";
import { PageHeader } from "@/components/ui/page-header";
import { useBudget } from "@/lib/context/BudgetContext";
import { AccountsGrid } from "@/components/AccountsGrid";
import { AddTransactionModal } from "@/components/AddTransactionModal";
import { AddAccountModal } from "@/components/AddAccountModal";
import { TransferModal } from "@/components/TransferModal";
import { AuthModal } from "@/components/AuthModal";
import { CompanyLogo } from "@/components/CompanyLogo";
import { CheckCircle2, Plus, ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SectionHeader } from "@/components/ui/section-header";

export default function AccountsPage() {
	const [isAddTxOpen, setIsAddTxOpen] = useState(false);
	const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);
	const [isTransferOpen, setIsTransferOpen] = useState(false);
	const [isAuthOpen, setIsAuthOpen] = useState(false);

	const [selectedInst, setSelectedInst] = useState<{
		id?: string;
		name: string;
		type: any;
		balance?: string;
		accountNumber?: string;
		isNameFixed?: boolean;
	} | null>(null);

	const { accounts } = useBudget();

	const financialInstitutions = [
		{
			id: "cash",
			name: "Cash",
			type: "Cash Wallet",
			color: "bg-[#10b981]",
			image: "",
		},
		{
			id: "nbl",
			name: "Nepal Bank Limited (NBL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/nbl.png",
		},
		{
			id: "adbl",
			name: "Agricultural Development Bank Limited (ADBL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/adbl.png",
		},
		{
			id: "rbbl",
			name: "Rastriya Banijya Bank Limited (RBBL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/rbb.png",
		},
		{
			id: "nabil",
			name: "Nabil Bank Limited (NABIL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/nabilbank.png",
		},
		{
			id: "nimb",
			name: "Nepal Investment Mega Bank Limited (NIMB)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/nibl.png",
		},
		{
			id: "scb",
			name: "Standard Chartered Bank Nepal Limited (SCB)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/scb.png",
		},
		{
			id: "hbl",
			name: "Himalayan Bank Limited (HBL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/hbl.png",
		},
		{
			id: "sbi",
			name: "Nepal SBI Bank Limited (SBI)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/nsbi.webp",
		},
		{
			id: "ebl",
			name: "Everest Bank Limited (EBL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/ebl.png",
		},
		{
			id: "nica",
			name: "NIC ASIA Bank Limited (NICA)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/nicasia.png",
		},
		{
			id: "mbl",
			name: "Machhapuchchhre Bank Limited (MBL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/machhapuchhrebank.png",
		},
		{
			id: "kbl",
			name: "Kumari Bank Limited (KBL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/kumaribank.png",
		},
		{
			id: "lsl",
			name: "Laxmi Sunrise Bank Limited (LSL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/laxmisunrise.png",
		},
		{
			id: "sbl",
			name: "Siddhartha Bank Limited (SBL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/siddharthabank.png",
		},
		{
			id: "gbime",
			name: "Global IME Bank Limited (GBIME)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/globalime.png",
		},
		{
			id: "czbil",
			name: "Citizens Bank International Limited (CZBIL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/citizensbank.png",
		},
		{
			id: "pcbl",
			name: "Prime Commercial Bank Limited (PCBL)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/primebank.png",
		},
		{
			id: "nmb",
			name: "NMB Bank Limited (NMB)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/nmb.png",
		},
		{
			id: "prvu",
			name: "Prabhu Bank Limited (PRVU)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/prabhubank.png",
		},
		{
			id: "sanima",
			name: "Sanima Bank Limited (SANIMA)",
			type: "Commercial Bank",
			color: "bg-[#000000]",
			image: "/logos/sanimabank.png",
		},
	];

	return (
		<PageLayout
			onOpenAddTransaction={() => setIsAddTxOpen(true)}
			onOpenAddAccount={() => setIsAddAccountOpen(true)}>
			<PageHeader
				title="Accounts"
				description="Your banks, wallets and cash in one place."
				actions={
					<>
						<Button
							variant="outline"
							size="sm"
							onClick={() => setIsTransferOpen(true)}>
							<ArrowLeftRight className="h-4 w-4" /> Transfer
						</Button>
						<Button
							variant="primary"
							size="sm"
							onClick={() => setIsAddAccountOpen(true)}>
							<Plus className="h-4 w-4" /> Add account
						</Button>
					</>
				}
			/>

			<AccountsGrid
				onOpenAddAccount={() => {
					setSelectedInst(null);
					setIsAddAccountOpen(true);
				}}
				onOpenTransfer={() => setIsTransferOpen(true)}
				onEditAccount={(acc) => {
					const isPreListed = financialInstitutions.some(
						(inst) =>
							inst.id !== "custom" &&
							(acc.name
								.toLowerCase()
								.includes(inst.name.toLowerCase().replace(" (custom)", "")) ||
								acc.name.toLowerCase() === inst.id),
					);

					setSelectedInst({
						id: acc.id,
						name: acc.name,
						type: acc.type,
						balance: String(acc.balance),
						accountNumber: acc.account_number || "",
						isNameFixed: isPreListed,
					});
					setIsAddAccountOpen(true);
				}}
			/>

			<section className="mt-10">
				<SectionHeader
					title="Institutions"
					description="Quickly add a cash wallet or commercial bank account."
					className="mb-4"
				/>

				<ul className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 divide-y divide-zinc-100 dark:divide-zinc-800">
					{financialInstitutions.map((inst) => {
						const isAdded = accounts.some(
							(acc) =>
								acc.name.toLowerCase() === inst.name.toLowerCase() ||
								acc.name.toLowerCase().includes(inst.id),
						);

						return (
							<li
								key={inst.id}
								className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3">
								<div className="flex items-center gap-3 flex-1 min-w-0">
									<div className="w-9 h-9 shrink-0 rounded-lg overflow-hidden flex items-center justify-center">
										<CompanyLogo
											name={inst.name}
											image={inst.image}
											width={36}
											height={36}
											className="object-contain w-full h-full"
										/>
									</div>
									<div className="min-w-0">
										<p className="text-sm font-medium text-zinc-900 dark:text-white truncate">
											{inst.name}
										</p>
										<p className="text-[13px] text-zinc-500 dark:text-zinc-400">
											{inst.type}
										</p>
									</div>
								</div>

								<div className="flex items-center gap-2 flex-wrap sm:justify-end pl-12 sm:pl-0">
									{isAdded ?
										<Badge variant="primary">
											<CheckCircle2 />
											Added
										</Badge>
									:	<Button
											variant="outline"
											size="sm"
											onClick={() => {
												const initialType =
													inst.type === "Cash Wallet" || inst.id === "cash" ?
														"cash"
													:	"bank";

												setSelectedInst({
													name: inst.name,
													type: initialType,
													isNameFixed: true,
												});
												setIsAddAccountOpen(true);
											}}>
											Add
										</Button>
									}
								</div>
							</li>
						);
					})}
				</ul>
			</section>

			<AddTransactionModal
				isOpen={isAddTxOpen}
				onClose={() => setIsAddTxOpen(false)}
			/>

			<AddAccountModal
				isOpen={isAddAccountOpen}
				onClose={() => {
					setIsAddAccountOpen(false);
					setSelectedInst(null);
				}}
				initialName={selectedInst?.name}
				initialType={selectedInst?.type}
				editAccountId={selectedInst?.id}
				initialBalance={selectedInst?.balance}
				initialAccountNumber={selectedInst?.accountNumber}
				isNameFixed={selectedInst?.isNameFixed}
			/>

			<TransferModal
				isOpen={isTransferOpen}
				onClose={() => setIsTransferOpen(false)}
			/>

			<AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
		</PageLayout>
	);
}
