"use client";

import React from "react";
import { useBudget } from "@/lib/context/BudgetContext";
import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

interface MonthSelectorProps {
	className?: string;
	variant?: "compact" | "full" | "inline";
}

export function MonthSelector({ className }: MonthSelectorProps) {
	const {
		selectedYear,
		selectedMonth,
		availableYears,
		availableMonths,
		isCurrentMonthSelected,
		setSelectedMonth,
		setSelectedYear,
		resetToCurrentMonth,
		dateSystem,
	} = useBudget();

	return (
		<div className={cn("flex items-center gap-2", className)}>
			{/* Month Dropdown Select */}
			<Select
				value={String(selectedMonth)}
				onValueChange={(v) => v && setSelectedMonth(parseInt(v, 10))}>
				<SelectTrigger className="h-9 min-w-[120px] text-sm" aria-label="Month">
					<SelectValue>
						{availableMonths[selectedMonth]?.label || selectedMonth}
					</SelectValue>
				</SelectTrigger>
				<SelectContent className="max-h-[280px]">
					{availableMonths.map((m) => (
						<SelectItem
							key={m.value}
							value={String(m.value)}
							disabled={m.disabled}
							>
							{m.label} {dateSystem === "BS" ? `(${m.shortLabel})` : ""}
						</SelectItem>
					))}
				</SelectContent>
			</Select>

			{/* Year Dropdown Select */}
			<Select
				value={String(selectedYear)}
				onValueChange={(v) => v && setSelectedYear(parseInt(v, 10))}>
				<SelectTrigger className="h-9 min-w-[90px] text-sm tabular-nums" aria-label="Year">
					<SelectValue>
						{selectedYear} {dateSystem === "BS" ? "BS" : ""}
					</SelectValue>
				</SelectTrigger>
				<SelectContent className="max-h-[280px]">
					{availableYears.map((y) => (
						<SelectItem key={y} value={String(y)} className="tabular-nums">
							{y} {dateSystem === "BS" ? "BS" : ""}
						</SelectItem>
					))}
				</SelectContent>
			</Select>

			{!isCurrentMonthSelected && (
				<Button
					type="button"
					variant="ghost"
					size="sm"
					onClick={resetToCurrentMonth}
					className="shrink-0"
					title="Go back to the current month">
					<RotateCcw />
					This month
				</Button>
			)}
		</div>
	);
}
