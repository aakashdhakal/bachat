"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useBudget } from "@/lib/context/BudgetContext";
import { useSession } from "next-auth/react";
import { safeSignOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import {
	Search,
	LogOut,
	Settings,
	Eye,
	EyeOff,
	Loader2,
	Calculator,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CommandPalette } from "@/components/CommandPalette";
import { toast } from "@/components/ui/toast";
import { NotificationCenter } from "@/components/NotificationCenter";

interface NavbarProps {
	onOpenAddTransaction?: () => void;
	onOpenAddAccount?: () => void;
}

export function Navbar({
	onOpenAddTransaction,
	onOpenAddAccount,
}: NavbarProps) {
	const pathname = usePathname();
	const { isAmountHidden, toggleAmountHidden, user: budgetUser } = useBudget();
	const { data: session } = useSession();
	const user = session?.user || budgetUser;
	const rawProfilePic =
		(user as any)?.image || (user as any)?.avatar_url || budgetUser?.avatar_url;
	const displayName =
		(user as any)?.name ||
		(user as any)?.full_name ||
		budgetUser?.full_name ||
		user?.email ||
		"User";

	const getHighResAvatarUrl = (url?: string) => {
		if (!url) return undefined;
		if (url.includes("googleusercontent.com")) {
			return url.replace(/=s\d+(-c)?$/, "=s256-c");
		}
		return url;
	};

	const profilePic = getHighResAvatarUrl(rawProfilePic);

	const getUserInitials = (nameStr: string) => {
		if (!nameStr) return "U";
		const clean = nameStr.replace(/@.*$/, "").trim();
		const parts = clean.split(/\s+/).filter(Boolean);
		if (parts.length >= 2) {
			return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
		}
		return clean.substring(0, 2).toUpperCase();
	};

	const [isSigningOut, setIsSigningOut] = useState(false);
	const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
	const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
	const [isMac, setIsMac] = useState(false);
	const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);

	const userMenuRef = useRef<HTMLDivElement>(null);

	// Detect platform for keyboard shortcut display
	useEffect(() => {
		if (typeof window !== "undefined") {
			setIsMac(/(Mac|iPhone|iPod|iPad)/i.test(navigator.userAgent));
		}
	}, []);

	// Listen for custom toggle events
	useEffect(() => {
		const handleToggleCommand = () => {
			setIsCommandPaletteOpen((prev) => !prev);
		};

		window.addEventListener("toggle-command-palette", handleToggleCommand);
		return () =>
			window.removeEventListener("toggle-command-palette", handleToggleCommand);
	}, []);

	// Listen for calculator open/close state changes
	useEffect(() => {
		const handleCalcState = (e: Event) => {
			const customEvent = e as CustomEvent<{ isOpen?: boolean }>;
			setIsCalculatorOpen(Boolean(customEvent.detail?.isOpen));
		};

		window.addEventListener("calculator-state-change", handleCalcState);
		// Query current calculator state in case it is already open
		window.dispatchEvent(new CustomEvent("query-calculator-state"));
		return () => {
			window.removeEventListener("calculator-state-change", handleCalcState);
		};
	}, []);

	// Listen for close-user-menu event
	useEffect(() => {
		const handleCloseUserMenu = () => setIsUserMenuOpen(false);
		window.addEventListener("close-user-menu", handleCloseUserMenu);
		return () =>
			window.removeEventListener("close-user-menu", handleCloseUserMenu);
	}, []);

	// Close menus when route changes
	useEffect(() => {
		setIsUserMenuOpen(false);
	}, [pathname]);

	// Close menu on click outside
	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			if (
				userMenuRef.current &&
				!userMenuRef.current.contains(event.target as Node)
			) {
				setIsUserMenuOpen(false);
			}
		};

		if (isUserMenuOpen) {
			document.addEventListener("mousedown", handleClickOutside);
		}
		return () => {
			document.removeEventListener("mousedown", handleClickOutside);
		};
	}, [isUserMenuOpen]);

	const handleSignOut = async () => {
		setIsUserMenuOpen(false);
		setIsSigningOut(true);
		toast.add({
			title: "Signing out…",
			description: "See you soon.",
			type: "info",
		});
		await safeSignOut("/login");
	};

	const initials = getUserInitials(displayName);

	return (
		<>
			<header className="sticky top-0 z-40 h-14 w-full border-b border-zinc-200 bg-white px-4 sm:px-6 lg:px-8 dark:border-zinc-800 dark:bg-zinc-950">
				<div className="flex h-full w-full items-center justify-between gap-3 sm:gap-4">
					{/* Left: logo on mobile (desktop shows the sidebar logo) */}
					<div className="flex shrink-0 items-center md:hidden">
						<Link href="/" className="flex shrink-0 items-center" aria-label="Bachat home">
							<Image
								src="/logo.svg"
								alt="Bachat"
								width={115}
								height={32}
								className="h-7 w-auto dark:hidden"
								priority
							/>
							<Image
								src="/logo-for-dark.svg"
								alt="Bachat"
								width={115}
								height={32}
								className="hidden h-7 w-auto dark:block"
								priority
							/>
						</Link>
					</div>

					{/* Center: search trigger */}
					<div className="hidden max-w-sm flex-1 sm:block">
						<button
							type="button"
							onClick={() => {
								window.dispatchEvent(new CustomEvent("close-notifications"));
								window.dispatchEvent(new CustomEvent("close-calculator"));
								setIsUserMenuOpen(false);
								setIsCommandPaletteOpen(true);
							}}
							className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-500 transition-colors outline-none hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-emerald-500/40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800">
							<span className="flex min-w-0 items-center gap-2">
								<Search className="h-4 w-4 shrink-0 text-zinc-400" />
								<span className="truncate">Search…</span>
							</span>
							<kbd className="hidden shrink-0 items-center rounded border border-zinc-200 px-1.5 py-0.5 text-xs text-zinc-500 lg:inline-flex dark:border-zinc-700 dark:text-zinc-400">
								{isMac ? "⌘" : "Ctrl"} K
							</kbd>
						</button>
					</div>

					{/* Right: utilities + user menu */}
					<div className="ml-auto flex items-center gap-2">
						<div className="flex items-center gap-0.5">
							{/* Mobile search */}
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								isActive={isCommandPaletteOpen}
								aria-expanded={isCommandPaletteOpen}
								onClick={() => setIsCommandPaletteOpen(true)}
								className="sm:hidden"
								aria-label="Search">
								<Search className="h-4 w-4" />
							</Button>

							{/* Hide amounts */}
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								isActive={isAmountHidden}
								aria-pressed={isAmountHidden}
								onClick={toggleAmountHidden}
								title={isAmountHidden ? "Show amounts" : "Hide amounts"}
								aria-label={isAmountHidden ? "Show amounts" : "Hide amounts"}>
								{isAmountHidden ?
									<EyeOff className="h-4 w-4" />
								:	<Eye className="h-4 w-4" />}
							</Button>

							{/* Calculator */}
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								isActive={isCalculatorOpen}
								aria-expanded={isCalculatorOpen}
								data-calculator-trigger="true"
								onClick={() => {
									if (!isCalculatorOpen) {
										window.dispatchEvent(
											new CustomEvent("close-notifications"),
										);
										setIsUserMenuOpen(false);
									}
									window.dispatchEvent(new CustomEvent("toggle-calculator"));
								}}
								title="Calculator"
								aria-label="Open calculator">
								<Calculator className="h-4 w-4" />
							</Button>

							<NotificationCenter />

							<ThemeToggle />
						</div>

						{/* User menu */}
						<div ref={userMenuRef} className="relative">
							<button
								type="button"
								onClick={() => {
									if (!isUserMenuOpen) {
										window.dispatchEvent(
											new CustomEvent("close-notifications"),
										);
										window.dispatchEvent(new CustomEvent("close-calculator"));
									}
									setIsUserMenuOpen(!isUserMenuOpen);
								}}
								aria-label="Account menu"
								aria-expanded={isUserMenuOpen}
								aria-haspopup="menu"
								className={cn(
									"relative flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500/40",
									isUserMenuOpen ?
										"border-emerald-500"
									:	"border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700",
								)}>
								{profilePic ?
									/* eslint-disable-next-line @next/next/no-img-element */
									<img
										src={profilePic}
										alt={displayName}
										referrerPolicy="no-referrer"
										loading="eager"
										decoding="async"
										className="h-full w-full select-none rounded-full object-cover"
									/>
								:	<span className="flex h-full w-full select-none items-center justify-center rounded-full bg-zinc-100 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
										{initials}
									</span>
								}
							</button>

							{isUserMenuOpen && (
								<div
									role="menu"
									className="absolute top-full right-0 z-[150] mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-zinc-200 bg-white p-1 shadow-lg animate-in fade-in-0 zoom-in-95 duration-150 dark:border-zinc-800 dark:bg-zinc-900">
									{/* User info */}
									<div className="flex items-center gap-3 px-2 py-2">
										<div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
											{profilePic ?
												/* eslint-disable-next-line @next/next/no-img-element */
												<img
													src={profilePic}
													alt=""
													referrerPolicy="no-referrer"
													className="h-full w-full rounded-full object-cover"
												/>
											:	<span className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
													{initials}
												</span>
											}
										</div>
										<div className="min-w-0 flex-1">
											<p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
												{displayName}
											</p>
											{user?.email && (
												<p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
													{user.email}
												</p>
											)}
										</div>
									</div>

									<div className="my-1 h-px bg-zinc-100 dark:bg-zinc-800" />

									<Link
										href="/settings"
										role="menuitem"
										onClick={() => setIsUserMenuOpen(false)}
										className="flex h-9 items-center gap-2 rounded-md px-2 text-sm text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800">
										<Settings className="h-4 w-4 text-zinc-400" />
										Settings
									</Link>
									<button
										type="button"
										role="menuitem"
										onClick={handleSignOut}
										disabled={isSigningOut}
										className="flex h-9 w-full items-center gap-2 rounded-md px-2 text-left text-sm text-rose-600 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-zinc-800">
										{isSigningOut ?
											<Loader2 className="h-4 w-4 animate-spin" />
										:	<LogOut className="h-4 w-4" />}
										Sign out
									</button>
								</div>
							)}
						</div>
					</div>
				</div>
			</header>

			{/* Command Palette Modal */}
			<CommandPalette
				isOpen={isCommandPaletteOpen}
				onClose={() => setIsCommandPaletteOpen(false)}
				onOpenAddTransaction={onOpenAddTransaction}
				onOpenAddAccount={onOpenAddAccount}
			/>
		</>
	);
}
