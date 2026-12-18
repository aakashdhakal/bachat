"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, LayoutDashboard, MoreHorizontal, Settings, Wallet, X, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { isNavActive, useNavGroups } from "@/components/Sidebar";

const PRIMARY = [
	{ href: "/", label: "Home", icon: LayoutDashboard },
	{ href: "/transactions", label: "Activity", icon: ArrowLeftRight },
	{ href: "/accounts", label: "Accounts", icon: Wallet },
	{ href: "/bills", label: "Bills", icon: Zap },
];

/** Bottom tab bar for phones: four main sections plus "More" for the rest. */
export function MobileNav() {
	const pathname = usePathname();
	const groups = useNavGroups();
	const [moreOpen, setMoreOpen] = useState(false);
	const primaryHrefs = new Set(PRIMARY.map((p) => p.href));
	const moreItems = [
		...groups.flatMap((g) => g.items).filter((i) => !primaryHrefs.has(i.href)),
		{ href: "/settings", label: "Settings", icon: Settings },
	];
	const moreActive = moreItems.some((i) => isNavActive(pathname, i.href));

	useEffect(() => setMoreOpen(false), [pathname]);

	return (
		<>
			{moreOpen && (
				<div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="More pages">
					<button className="absolute inset-0 bg-black/30" aria-label="Close" onClick={() => setMoreOpen(false)} />
					<div className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-zinc-200 bg-white p-4 pb-[calc(env(safe-area-inset-bottom)+5rem)] dark:border-zinc-800 dark:bg-zinc-900 animate-in slide-in-from-bottom duration-200">
						<div className="mb-3 flex items-center justify-between">
							<p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">More</p>
							<button onClick={() => setMoreOpen(false)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Close">
								<X className="h-4 w-4" />
							</button>
						</div>
						<div className="grid grid-cols-3 gap-2">
							{moreItems.map((item) => {
								const Icon = item.icon;
								const active = isNavActive(pathname, item.href);
								return (
									<Link
										key={item.href}
										href={item.href}
										className={cn(
											"flex flex-col items-center gap-1.5 rounded-xl p-3 text-xs",
											active ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800",
										)}>
										<Icon className="h-5 w-5" />
										{item.label}
									</Link>
								);
							})}
						</div>
					</div>
				</div>
			)}

			<nav
				className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-zinc-800 dark:bg-zinc-950 md:hidden"
				aria-label="Main">
				<div className="mx-auto grid h-16 max-w-md grid-cols-5">
					{PRIMARY.map((item) => {
						const Icon = item.icon;
						const active = isNavActive(pathname, item.href);
						return (
							<Link
								key={item.href}
								href={item.href}
								aria-current={active ? "page" : undefined}
								className={cn(
									"flex flex-col items-center justify-center gap-1 text-xs font-medium",
									active ? "text-emerald-700 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400",
								)}>
								<Icon className="h-5 w-5" />
								{item.label}
							</Link>
						);
					})}
					<button
						onClick={() => setMoreOpen((o) => !o)}
						aria-expanded={moreOpen}
						className={cn(
							"flex flex-col items-center justify-center gap-1 text-xs font-medium",
							moreActive || moreOpen ? "text-emerald-700 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400",
						)}>
						<MoreHorizontal className="h-5 w-5" />
						More
					</button>
				</div>
			</nav>
		</>
	);
}
