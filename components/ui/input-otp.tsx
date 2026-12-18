"use client";

import * as React from "react";
import {
	OTPInput,
	OTPInputContext,
	REGEXP_ONLY_DIGITS,
	REGEXP_ONLY_CHARS,
	REGEXP_ONLY_DIGITS_AND_CHARS,
} from "input-otp";
import { Minus } from "lucide-react";

import { cn } from "@/lib/utils";

function InputOTP({
	className,
	containerClassName,
	...props
}: React.ComponentProps<typeof OTPInput> & {
	containerClassName?: string;
}) {
	return (
		<OTPInput
			data-slot="input-otp"
			containerClassName={cn(
				"flex items-center justify-center gap-2 has-disabled:opacity-50 select-none",
				containerClassName,
			)}
			className={cn("disabled:cursor-not-allowed", className)}
			{...props}
		/>
	);
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="input-otp-group"
			className={cn("flex items-center gap-2", className)}
			{...props}
		/>
	);
}

function InputOTPSlot({
	index,
	className,
	...props
}: React.ComponentProps<"div"> & {
	index: number;
}) {
	const inputOTPContext = React.useContext(OTPInputContext);
	const slot = inputOTPContext?.slots[index] ?? {};
	const { char, hasFakeCaret, isActive } = slot;

	return (
		<div
			data-slot="input-otp-slot"
			data-active={isActive}
			className={cn(
				"relative flex h-12 w-11 items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 shadow-2xs transition-all duration-150 outline-none",
				isActive &&
					"z-10 border-emerald-500 ring-2 ring-emerald-500/20 dark:border-emerald-500 dark:ring-emerald-500/25 scale-[1.02] shadow-xs bg-emerald-50/10 dark:bg-emerald-950/20",
				className,
			)}
			{...props}>
			{char}
			{hasFakeCaret && (
				<div className="pointer-events-none absolute inset-0 flex items-center justify-center">
					<div className="h-5 w-0.5 animate-caret-blink bg-emerald-600 dark:bg-emerald-400 rounded-full" />
				</div>
			)}
		</div>
	);
}

function InputOTPSeparator({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="input-otp-separator"
			role="separator"
			className={cn(
				"text-zinc-400 dark:text-zinc-600 px-0.5 font-bold flex items-center justify-center",
				className,
			)}
			{...props}>
			<Minus className="h-4 w-4 stroke-[2.5]" />
		</div>
	);
}

export {
	InputOTP,
	InputOTPGroup,
	InputOTPSlot,
	InputOTPSeparator,
	REGEXP_ONLY_DIGITS,
	REGEXP_ONLY_CHARS,
	REGEXP_ONLY_DIGITS_AND_CHARS,
};
