"use client";

import React, { useState, useEffect, useRef } from "react";
import { useBudget } from "@/lib/context/BudgetContext";
import {
	adToBs,
	bsToAd,
	formatAppDate,
	NEPALI_MONTHS_EN,
	NEPALI_MONTHS_NP,
} from "@/lib/utils/nepaliDate";
import NepaliDate from "nepali-date-converter";
import {
	Calendar as CalendarIcon,
	ChevronLeft,
	ChevronRight,
	ChevronDown,
	Check,
} from "lucide-react";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AppDatePickerProps {
	value?: string; // YYYY-MM-DD ISO string
	onChange: (dateISO: string) => void;
	className?: string;
	placeholder?: string;
	disabled?: boolean;
}

const FULL_ENGLISH_MONTHS = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
];

interface CalendarDropdownProps {
	value: number | string;
	onChange: (val: any) => void;
	options: { label: string; value: number | string; sub?: string }[];
	className?: string;
	menuWidth?: string;
}

function CalendarDropdown({
	value,
	onChange,
	options,
	className,
	menuWidth = "w-36",
}: CalendarDropdownProps) {
	const [isOpen, setIsOpen] = useState(false);
	const dropdownRef = useRef<HTMLDivElement>(null);

	const selectedOption =
		options.find((opt) => opt.value === value) || options[0];

	useEffect(() => {
		function handleClickOutside(event: MouseEvent) {
			if (
				dropdownRef.current &&
				!dropdownRef.current.contains(event.target as Node)
			) {
				setIsOpen(false);
			}
		}
		if (isOpen) {
			document.addEventListener("mousedown", handleClickOutside);
		}
		return () => {
			document.removeEventListener("mousedown", handleClickOutside);
		};
	}, [isOpen]);

	return (
		<div className="relative inline-block" ref={dropdownRef}>
			<button
				type="button"
				onClick={() => setIsOpen(!isOpen)}
				className={cn(
					"h-8 px-2 text-sm font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 flex items-center justify-between gap-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40",
					isOpen && "border-emerald-500",
					className,
				)}>
				<span className="truncate">{selectedOption?.label}</span>
				<ChevronDown
					className={cn(
						"h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500 shrink-0 transition-transform duration-150",
						isOpen && "rotate-180",
					)}
				/>
			</button>

			{isOpen && (
				<div
					className={cn(
						"absolute top-full mt-1 left-0 z-50 max-h-52 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1 text-zinc-900 dark:text-zinc-100 shadow-xl animate-in fade-in-0 zoom-in-95 duration-100",
						menuWidth,
					)}>
					<div className="space-y-0.5">
						{options.map((opt) => {
							const isSelected = opt.value === value;
							return (
								<button
									type="button"
									key={opt.value}
									onClick={() => {
										onChange(opt.value);
										setIsOpen(false);
									}}
									className={cn(
										"relative flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-sm outline-none select-none transition-colors",
										isSelected ?
											"bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300 font-medium"
										:	"text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white",
									)}>
									<span className="truncate">
										{opt.label}{" "}
										{opt.sub ?
											<span className="text-xs text-zinc-500 dark:text-zinc-400">
												({opt.sub})
											</span>
										:	null}
									</span>
									{isSelected && (
										<Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0 ml-1.5" />
									)}
								</button>
							);
						})}
					</div>
				</div>
			)}
		</div>
	);
}

export function AppDatePicker({
	value,
	onChange,
	className,
	placeholder = "Pick a date",
	disabled = false,
}: AppDatePickerProps) {
	const { dateSystem: appDateSystem = "BS" } = useBudget();
	const [isOpen, setIsOpen] = useState(false);

	// Initial date state
	const initialAdDate = value ? new Date(value) : new Date();
	const initialBs = adToBs(initialAdDate);

	// BS state
	const [bsYear, setBsYear] = useState<number>(initialBs.year);
	const [bsMonth, setBsMonth] = useState<number>(initialBs.month); // 0-11

	// AD state
	const [adYear, setAdYear] = useState<number>(initialAdDate.getFullYear());
	const [adMonth, setAdMonth] = useState<number>(initialAdDate.getMonth()); // 0-11

	// Sync state whenever value or dateSystem changes
	useEffect(() => {
		if (value) {
			const ad = new Date(value);
			if (!isNaN(ad.getTime())) {
				setAdYear(ad.getFullYear());
				setAdMonth(ad.getMonth());
				const bs = adToBs(ad);
				setBsYear(bs.year);
				setBsMonth(bs.month);
			}
		}
	}, [value, appDateSystem]);

	// BS Calendar Calculations
	const getBsMonthDays = (year: number, month: number): number => {
		for (let d = 32; d >= 28; d--) {
			try {
				const nepDate = new NepaliDate(year, month, d);
				if (nepDate.getMonth() === month) return d;
			} catch (e) {}
		}
		return 30;
	};

	const getBsFirstDayOfWeek = (year: number, month: number): number => {
		try {
			const nepDate = new NepaliDate(year, month, 1);
			return nepDate.getDay();
		} catch (e) {
			return 0;
		}
	};

	// AD Calendar Calculations
	const getAdMonthDays = (year: number, month: number): number => {
		return new Date(year, month + 1, 0).getDate();
	};

	const getAdFirstDayOfWeek = (year: number, month: number): number => {
		return new Date(year, month, 1).getDay();
	};

	// Navigation BS
	const handlePrevBsMonth = () => {
		if (bsMonth === 0) {
			setBsMonth(11);
			setBsYear(bsYear - 1);
		} else {
			setBsMonth(bsMonth - 1);
		}
	};

	const handleNextBsMonth = () => {
		if (bsMonth === 11) {
			setBsMonth(0);
			setBsYear(bsYear + 1);
		} else {
			setBsMonth(bsMonth + 1);
		}
	};

	// Navigation AD
	const handlePrevAdMonth = () => {
		if (adMonth === 0) {
			setAdMonth(11);
			setAdYear(adYear - 1);
		} else {
			setAdMonth(adMonth - 1);
		}
	};

	const handleNextAdMonth = () => {
		if (adMonth === 11) {
			setAdMonth(0);
			setAdYear(adYear + 1);
		} else {
			setAdMonth(adMonth + 1);
		}
	};

	// Select handlers
	const handleSelectBsDay = (day: number) => {
		const adDate = bsToAd(bsYear, bsMonth, day);
		const pad = (n: number) => n.toString().padStart(2, "0");
		const isoString = `${adDate.getFullYear()}-${pad(adDate.getMonth() + 1)}-${pad(adDate.getDate())}`;
		onChange(isoString);
		setIsOpen(false);
	};

	const handleSelectAdDay = (day: number) => {
		const pad = (n: number) => n.toString().padStart(2, "0");
		const isoString = `${adYear}-${pad(adMonth + 1)}-${pad(day)}`;
		onChange(isoString);
		setIsOpen(false);
	};

	const handleSelectToday = () => {
		const now = new Date();
		const pad = (n: number) => n.toString().padStart(2, "0");
		const isoString = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
		onChange(isoString);

		const bsNow = adToBs(now);
		setBsYear(bsNow.year);
		setBsMonth(bsNow.month);

		setAdYear(now.getFullYear());
		setAdMonth(now.getMonth());

		setIsOpen(false);
	};

	// Selected date status
	const selectedBs = value ? adToBs(value) : null;
	const selectedAd = value ? new Date(value) : null;
	const todayAd = new Date();
	const todayBs = adToBs(todayAd);

	// Year options: 2068 to 2090 for BS, 2012 to 2035 for AD
	const bsYearOptions = Array.from({ length: 25 }, (_, i) => ({
		label: String(2068 + i),
		value: 2068 + i,
	}));
	const adYearOptions = Array.from({ length: 25 }, (_, i) => ({
		label: String(2012 + i),
		value: 2012 + i,
	}));

	const nepaliMonthOptions = NEPALI_MONTHS_EN.map((m, idx) => ({
		label: m,
		sub: NEPALI_MONTHS_NP[idx],
		value: idx,
	}));

	const englishMonthOptions = FULL_ENGLISH_MONTHS.map((m, idx) => ({
		label: m,
		value: idx,
	}));

	return (
		<Popover open={isOpen} onOpenChange={setIsOpen} modal={false}>
			<PopoverTrigger
				disabled={disabled}
				className={cn(
					"inline-flex h-10 w-full items-center justify-start gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-left text-sm font-normal text-zinc-900 dark:text-zinc-100 whitespace-nowrap transition-colors outline-none hover:bg-zinc-50 dark:hover:bg-zinc-800/60 focus-visible:border-emerald-500 focus-visible:ring-3 focus-visible:ring-emerald-500/15 disabled:pointer-events-none disabled:opacity-50",
					!value && "text-zinc-400 dark:text-zinc-500",
					className,
				)}>
				<CalendarIcon className="h-4 w-4 text-zinc-400 shrink-0" />
				<span className="truncate">
					{value ? formatAppDate(value, appDateSystem) : placeholder}
				</span>
			</PopoverTrigger>

			<PopoverContent
				align="start"
				side="bottom"
				sideOffset={4}
				className="w-auto p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-lg z-[120]">
				{appDateSystem === "BS" ?
					/* Bikram Sambat (B.S.) Calendar */
					<div className="w-[260px] space-y-3">
						{/* Header: Prev, Month Select, Year Select, Next */}
						<div className="flex items-center justify-between gap-1">
							<Button
								type="button"
								variant="ghost"
								size="icon-xs"
								onClick={handlePrevBsMonth}
								aria-label="Previous month"
								title="Previous month">
								<ChevronLeft className="h-4 w-4" />
							</Button>

							<div className="flex items-center gap-1.5 justify-center">
								{/* Custom Month Dropdown */}
								<CalendarDropdown
									value={bsMonth}
									onChange={(val) => setBsMonth(Number(val))}
									options={nepaliMonthOptions}
									className="w-[116px]"
									menuWidth="w-40"
								/>

								{/* Custom Year Dropdown */}
								<CalendarDropdown
									value={bsYear}
									onChange={(val) => setBsYear(Number(val))}
									options={bsYearOptions}
									className="w-[76px] tabular-nums"
									menuWidth="w-24"
								/>
							</div>

							<Button
								type="button"
								variant="ghost"
								size="icon-xs"
								onClick={handleNextBsMonth}
								aria-label="Next month"
								title="Next month">
								<ChevronRight className="h-4 w-4" />
							</Button>
						</div>

						{/* Weekday Labels */}
						<div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-zinc-500 dark:text-zinc-400">
							<span>Su</span>
							<span>Mo</span>
							<span>Tu</span>
							<span>We</span>
							<span>Th</span>
							<span>Fr</span>
							<span>Sa</span>
						</div>

						{/* Day Grid BS */}
						<div className="grid grid-cols-7 gap-1">
							{Array.from({ length: getBsFirstDayOfWeek(bsYear, bsMonth) }).map(
								(_, i) => (
									<div key={`bs-offset-${i}`} className="h-8 w-8" />
								),
							)}

							{Array.from({ length: getBsMonthDays(bsYear, bsMonth) }).map(
								(_, i) => {
									const dayNum = i + 1;
									const isSelected =
										selectedBs &&
										selectedBs.year === bsYear &&
										selectedBs.month === bsMonth &&
										selectedBs.day === dayNum;

									const isToday =
										todayBs.year === bsYear &&
										todayBs.month === bsMonth &&
										todayBs.day === dayNum;

									return (
										<button
											type="button"
											key={`bs-day-${dayNum}`}
											onClick={() => handleSelectBsDay(dayNum)}
											className={cn(
												"h-8 w-8 rounded-md text-sm tabular-nums flex items-center justify-center transition-colors",
												isSelected ? "bg-emerald-700 text-white font-medium dark:bg-emerald-500 dark:text-emerald-950"
												: isToday ?
													"font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
												:	"text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800",
											)}>
											{dayNum}
										</button>
									);
								},
							)}
						</div>

						{/* Footer Quick Action */}
						<div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800">
							<span className="text-xs text-zinc-500 dark:text-zinc-400">
								B.S.
							</span>
							<button
								type="button"
								onClick={handleSelectToday}
								className="text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4">
								Today (आज)
							</button>
						</div>
					</div>
				:	/* Gregorian (A.D.) Calendar */
					<div className="w-[260px] space-y-3">
						{/* Header: Prev, Month Select, Year Select, Next */}
						<div className="flex items-center justify-between gap-1">
							<Button
								type="button"
								variant="ghost"
								size="icon-xs"
								onClick={handlePrevAdMonth}
								aria-label="Previous month"
								title="Previous month">
								<ChevronLeft className="h-4 w-4" />
							</Button>

							<div className="flex items-center gap-1.5 justify-center">
								{/* Custom Month Dropdown */}
								<CalendarDropdown
									value={adMonth}
									onChange={(val) => setAdMonth(Number(val))}
									options={englishMonthOptions}
									className="w-[116px]"
									menuWidth="w-36"
								/>

								{/* Custom Year Dropdown */}
								<CalendarDropdown
									value={adYear}
									onChange={(val) => setAdYear(Number(val))}
									options={adYearOptions}
									className="w-[76px] tabular-nums"
									menuWidth="w-24"
								/>
							</div>

							<Button
								type="button"
								variant="ghost"
								size="icon-xs"
								onClick={handleNextAdMonth}
								aria-label="Next month"
								title="Next month">
								<ChevronRight className="h-4 w-4" />
							</Button>
						</div>

						{/* Weekday Labels */}
						<div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-zinc-500 dark:text-zinc-400">
							<span>Su</span>
							<span>Mo</span>
							<span>Tu</span>
							<span>We</span>
							<span>Th</span>
							<span>Fr</span>
							<span>Sa</span>
						</div>

						{/* Day Grid AD */}
						<div className="grid grid-cols-7 gap-1">
							{Array.from({ length: getAdFirstDayOfWeek(adYear, adMonth) }).map(
								(_, i) => (
									<div key={`ad-offset-${i}`} className="h-8 w-8" />
								),
							)}

							{Array.from({ length: getAdMonthDays(adYear, adMonth) }).map(
								(_, i) => {
									const dayNum = i + 1;
									const isSelected =
										selectedAd &&
										!isNaN(selectedAd.getTime()) &&
										selectedAd.getFullYear() === adYear &&
										selectedAd.getMonth() === adMonth &&
										selectedAd.getDate() === dayNum;

									const isToday =
										todayAd.getFullYear() === adYear &&
										todayAd.getMonth() === adMonth &&
										todayAd.getDate() === dayNum;

									return (
										<button
											type="button"
											key={`ad-day-${dayNum}`}
											onClick={() => handleSelectAdDay(dayNum)}
											className={cn(
												"h-8 w-8 rounded-md text-sm tabular-nums flex items-center justify-center transition-colors",
												isSelected ? "bg-emerald-700 text-white font-medium dark:bg-emerald-500 dark:text-emerald-950"
												: isToday ?
													"font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
												:	"text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800",
											)}>
											{dayNum}
										</button>
									);
								},
							)}
						</div>

						{/* Footer Quick Action */}
						<div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800">
							<span className="text-xs text-zinc-500 dark:text-zinc-400">
								A.D.
							</span>
							<button
								type="button"
								onClick={handleSelectToday}
								className="text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4">
								Today
							</button>
						</div>
					</div>
				}
			</PopoverContent>
		</Popover>
	);
}
