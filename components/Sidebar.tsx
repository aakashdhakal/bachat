"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
	LayoutDashboard,
	ArrowLeftRight,
	PieChart,
	Wallet,
	Settings,
	Zap,
	LineChart,
	Handshake,
	PanelLeftClose,
	PanelLeftOpen,
} from "lucide-react";
import { useBudget } from "@/lib/context/BudgetContext";
import { SplitserIcon } from "@/components/SplitserIcon";
import { useSidebar } from "@/lib/context/SidebarContext";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: React.ElementType; badge?: number };

export function isNavActive(pathname: string, href: string) {
	return pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
}

/** Navigation shared by the desktop sidebar and the mobile "More" sheet. */
export function useNavGroups() {
	const { bills, transactions } = useBudget();
	const unpaidBills = bills?.filter((b) => b.status === "pending").length || 0;
	const pendingTx = transactions?.filter((t) => t.status === "pending").length || 0;

	const groups: { label: string; items: NavItem[] }[] = [
		{
			label: "Money",
			items: [
				{ href: "/", label: "Dashboard", icon: LayoutDashboard },
				{ href: "/transactions", label: "Transactions", icon: ArrowLeftRight, badge: pendingTx || undefined },
				{ href: "/accounts", label: "Accounts", icon: Wallet },
				{ href: "/bills", label: "Bills", icon: Zap, badge: unpaidBills || undefined },
			],
		},
		{
			label: "Planning",
			items: [
				{ href: "/budgets", label: "Budgets", icon: PieChart },
				{ href: "/ledger", label: "Lend & borrow", icon: Handshake },
				{ href: "/splitser", label: "Splitser", icon: SplitserIcon },
				{ href: "/portfolio", label: "Portfolio", icon: LineChart },
			],
		},
	];
	return groups;
}

function NavLink({ item, active, collapsed }: { item: NavItem; active: boolean; collapsed: boolean }) {
	const Icon = item.icon;
	return (
		<Link
			href={item.href}
			title={collapsed ? item.label : undefined}
			aria-current={active ? "page" : undefined}
			className={cn(
				"group relative flex h-9 items-center gap-3 rounded-lg text-sm transition-colors",
				collapsed ? "justify-center px-0" : "px-3",
				active
					? "bg-emerald-50 text-emerald-800 font-medium dark:bg-emerald-500/10 dark:text-emerald-300"
					: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100",
			)}>
			<Icon
				className={cn(
					"h-4 w-4 shrink-0",
					active ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-400 group-hover:text-zinc-600 dark:text-zinc-500 dark:group-hover:text-zinc-300",
				)}
			/>
			{!collapsed && <span className="truncate flex-1">{item.label}</span>}
			{!collapsed && item.badge !== undefined && (
				<span className="ml-auto min-w-5 rounded-full bg-zinc-100 px-1.5 text-center text-xs font-medium leading-5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
					{item.badge}
				</span>
			)}
			{collapsed && item.badge !== undefined && (
				<span className="absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500" aria-label={`${item.badge} pending`} />
			)}
		</Link>
	);
}

export function Sidebar() {
	const pathname = usePathname();
	const { collapsed, toggleCollapsed } = useSidebar();
	const groups = useNavGroups();
	const settingsActive = isNavActive(pathname, "/settings");

	return (
		<aside
			className={cn(
				"sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-zinc-200 bg-white transition-[width] duration-200 dark:border-zinc-800 dark:bg-zinc-950 md:flex",
				collapsed ? "w-16" : "w-60",
			)}>
			<div className={cn("flex h-14 shrink-0 items-center", collapsed ? "justify-center px-2" : "justify-between px-4")}>
				<Link href="/" className="flex items-center" aria-label="Bachat home">
					{collapsed ? (
						<Image src="/logo.png" alt="Bachat" width={28} height={28} className="h-7 w-7" priority />
					) : (
						<>
							<Image src="/logo.svg" alt="Bachat" width={120} height={32} className="h-9 w-auto dark:hidden" priority />
							<Image src="/logo-for-dark.svg" alt="Bachat" width={120} height={32} className="hidden h-9 w-auto dark:block" priority />
						</>
					)}
				</Link>
				{!collapsed && (
					<button
						onClick={toggleCollapsed}
						className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
						aria-label="Collapse sidebar">
						<PanelLeftClose className="h-4 w-4" />
					</button>
				)}
			</div>

			{collapsed && (
				<div className="flex justify-center px-2 pb-2">
					<button
						onClick={toggleCollapsed}
						className="flex w-full items-center justify-center rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
						aria-label="Expand sidebar">
						<PanelLeftOpen className="h-4 w-4" />
					</button>
				</div>
			)}

			<nav className={cn("flex-1 space-y-6 overflow-y-auto pt-2", collapsed ? "px-2" : "px-3")} aria-label="Main">
				{groups.map((group) => (
					<div key={group.label} className="space-y-0.5">
						{!collapsed && <p className="px-3 pb-1.5 text-xs font-medium text-zinc-400 dark:text-zinc-500">{group.label}</p>}
						{group.items.map((item) => (
							<NavLink key={item.href} item={item} active={isNavActive(pathname, item.href)} collapsed={collapsed} />
						))}
					</div>
				))}
			</nav>

			<div className={cn("shrink-0 border-t border-zinc-200 py-3 dark:border-zinc-800", collapsed ? "px-2" : "px-3")}>
				<NavLink item={{ href: "/settings", label: "Settings", icon: Settings }} active={settingsActive} collapsed={collapsed} />
			</div>
		</aside>
	);
}
