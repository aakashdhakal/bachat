"use client";

import React from "react";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
	DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { AlertTriangle, Loader2 } from "lucide-react";

interface ConfirmDeleteModalProps {
	isOpen: boolean;
	onClose: () => void;
	onConfirm: (revertBalance?: boolean) => void | Promise<void>;
	title?: string;
	description?: string;
	isLoading?: boolean;
	showRevertBalanceCheckbox?: boolean;
}

export function ConfirmDeleteModal({
	isOpen,
	onClose,
	onConfirm,
	title = "Are you sure?",
	description = "This action cannot be undone. This item will be permanently removed.",
	isLoading = false,
	showRevertBalanceCheckbox = false,
}: ConfirmDeleteModalProps) {
	const [revertBalance, setRevertBalance] = React.useState(true);

	// Reset state when modal opens
	React.useEffect(() => {
		if (isOpen) setRevertBalance(true);
	}, [isOpen]);

	return (
		<Dialog open={isOpen} onOpenChange={onClose}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>

				<form
					className="space-y-5"
					onSubmit={(e) => {
						e.preventDefault();
						onConfirm(showRevertBalanceCheckbox ? revertBalance : undefined);
					}}>
					{showRevertBalanceCheckbox && (
						<div className="flex items-start justify-between gap-4 rounded-lg border border-zinc-200 dark:border-zinc-800 p-3">
							<div className="min-w-0">
								<label
									htmlFor="revert-balance"
									className="text-sm font-medium text-zinc-900 dark:text-zinc-100 cursor-pointer">
									Undo the balance change
								</label>
								<p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
									Add back or take away this amount from the account.
								</p>
							</div>
							<Switch
								id="revert-balance"
								checked={revertBalance}
								onCheckedChange={setRevertBalance}
							/>
						</div>
					)}

					<DialogFooter>
						<Button
							type="button"
							variant="ghost"
							onClick={onClose}
							disabled={isLoading}>
							Cancel
						</Button>
						<Button type="submit" disabled={isLoading} variant="destructive">
							{isLoading && <Loader2 className="animate-spin" />}
							Delete
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
