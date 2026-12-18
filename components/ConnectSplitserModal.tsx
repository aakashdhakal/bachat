"use client";

import React, { useState, useEffect } from "react";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
	DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SplitserIcon } from "@/components/SplitserIcon";
import {
	Loader2,
	CheckCircle2,
	Unlink,
	ShieldCheck,
	Mail,
	KeyRound,
} from "lucide-react";
import { toast } from "@/components/ui/toast";

interface ConnectSplitserModalProps {
	isOpen: boolean;
	onClose: () => void;
	onConnected?: () => void;
	isConnected?: boolean;
	connectedEmail?: string;
}

export function ConnectSplitserModal({
	isOpen,
	onClose,
	onConnected,
	isConnected = false,
	connectedEmail = "",
}: ConnectSplitserModalProps) {
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const [isDisconnecting, setIsDisconnecting] = useState(false);
	const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);

	useEffect(() => {
		if (isOpen) {
			setEmail(connectedEmail || "");
			setPassword("");
			setShowDisconnectConfirm(false);
		}
	}, [isOpen, connectedEmail]);

	const handleConnect = async () => {
		if (!email.trim() || !password.trim()) return;
		setIsLoading(true);
		try {
			const res = await fetch("/api/v1/splitser/login", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email: email.trim(), password }),
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.error || "Login failed");

			toast.add({
				title: "Splitser connected",
				description: `Logged in as ${data.account?.fullName || email}`,
				type: "success",
			});
			onConnected?.();
			onClose();
		} catch (err: any) {
			toast.add({
				title: "Connection failed",
				description: err.message || "Could not connect to Splitser.",
				type: "error",
			});
		} finally {
			setIsLoading(false);
		}
	};

	const handleDisconnect = async () => {
		setIsDisconnecting(true);
		try {
			const res = await fetch("/api/v1/splitser", { method: "DELETE" });
			if (!res.ok) throw new Error("Failed to disconnect");

			toast.add({
				title: "Splitser disconnected",
				description: "Your Splitser account has been unlinked.",
				type: "info",
			});
			onConnected?.();
			onClose();
		} catch (err: any) {
			toast.add({
				title: "Disconnect failed",
				description: err.message,
				type: "error",
			});
		} finally {
			setIsDisconnecting(false);
			setShowDisconnectConfirm(false);
		}
	};

	return (
		<Dialog open={isOpen} onOpenChange={onClose}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<div className="flex items-start gap-3">
						<SplitserIcon className="h-5 w-5 mt-0.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
						<div>
							<DialogTitle>
								{isConnected ? "Splitser connected" : "Connect Splitser"}
							</DialogTitle>
							<DialogDescription>
								{isConnected ?
									"Your Splitser account is linked"
								:	"Link your Splitser account to sync group expenses"}
							</DialogDescription>
						</div>
					</div>
				</DialogHeader>

				{isConnected && !showDisconnectConfirm ?
					<div className="space-y-4 py-3">
						<div className="flex items-center gap-3 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
							<CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden />
							<div className="min-w-0">
								<p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
									Connected
								</p>
								<p className="text-[13px] text-zinc-500 dark:text-zinc-400 truncate">
									{connectedEmail}
								</p>
							</div>
						</div>
						<DialogFooter>
							<Button
								variant="outline"
								size="sm"
								onClick={() => setShowDisconnectConfirm(true)}
								className="text-rose-600 dark:text-rose-400">
								<Unlink className="h-4 w-4" />
								<span>Disconnect</span>
							</Button>
						</DialogFooter>
					</div>
				: isConnected && showDisconnectConfirm ?
					<div className="space-y-4 py-3">
						<p className="text-sm text-zinc-600 dark:text-zinc-400">
							Are you sure you want to disconnect your Splitser account? Cached
							group data will be removed.
						</p>
						<DialogFooter>
							<Button
								variant="outline"
								size="sm"
								onClick={() => setShowDisconnectConfirm(false)}>
								Cancel
							</Button>
							<Button
								variant="destructive"
								size="sm"
								onClick={handleDisconnect}
								disabled={isDisconnecting}>
								{isDisconnecting ?
									<Loader2 className="h-4 w-4 animate-spin" />
								:	<Unlink className="h-4 w-4" />}
								<span>Disconnect</span>
							</Button>
						</DialogFooter>
					</div>
				:	<div className="space-y-4 py-3">
						<div className="flex items-start gap-2 text-[13px] text-zinc-500 dark:text-zinc-400">
							<ShieldCheck className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" aria-hidden />
							<span>
								Your Splitser credentials are stored securely and only used to
								sync group expense data.
							</span>
						</div>

						<div className="space-y-3">
							<div className="space-y-1.5">
								<Label htmlFor="splitser-email">
									Email
								</Label>
								<div className="relative">
									<Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
									<Input
										id="splitser-email"
										type="email"
										placeholder="your@email.com"
										value={email}
										onChange={(e) => setEmail(e.target.value)}
										className="pl-9"
										disabled={isLoading}
									/>
								</div>
							</div>
							<div className="space-y-1.5">
								<Label htmlFor="splitser-password">
									Password
								</Label>
								<div className="relative">
									<KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
									<Input
										id="splitser-password"
										type="password"
										placeholder="Your Splitser password"
										value={password}
										onChange={(e) => setPassword(e.target.value)}
										className="pl-9"
										disabled={isLoading}
										onKeyDown={(e) => e.key === "Enter" && handleConnect()}
									/>
								</div>
							</div>
						</div>

						<DialogFooter>
							<Button
								variant="primary"
								onClick={handleConnect}
								disabled={isLoading || !email.trim() || !password.trim()}
								className="w-full sm:w-auto">
								{isLoading ?
									<Loader2 className="h-4 w-4 animate-spin" />
								:	<SplitserIcon className="h-4 w-4" />}
								<span>{isLoading ? "Connecting…" : "Connect"}</span>
							</Button>
						</DialogFooter>
					</div>
				}
			</DialogContent>
		</Dialog>
	);
}
