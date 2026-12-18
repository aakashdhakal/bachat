"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
	Calculator,
	X,
	Delete,
	History,
	RotateCcw,
	Copy,
	Check,
	CornerDownLeft,
} from "lucide-react";
import { useBudget } from "@/lib/context/BudgetContext";
import { usePathname } from "next/navigation";

type HistoryEntry = {
	id: string;
	expression: string;
	result: string;
	timestamp: string;
};

export default function FloatingCalculator() {
	const { user } = useBudget();
	const pathname = usePathname();

	if (!user || pathname === "/login" || pathname === "/signup") {
		return null;
	}

	return <FloatingCalculatorInner />;
}

function FloatingCalculatorInner() {
	const [isOpen, setIsOpen] = useState(false);
	const [display, setDisplay] = useState("0");
	const [expression, setExpression] = useState("");
	const [prevResult, setPrevResult] = useState<string | null>(null);
	const [history, setHistory] = useState<HistoryEntry[]>([]);
	const [activeTab, setActiveTab] = useState<"calc" | "history">("calc");
	const [copied, setCopied] = useState(false);
	const calcRef = useRef<HTMLDivElement>(null);

	// Listen for toggle-calculator, query-calculator-state, and close-calculator events
	useEffect(() => {
		const handleToggleCalculator = () => {
			setIsOpen((prev) => {
				const next = !prev;
				if (next) {
					window.dispatchEvent(new CustomEvent("close-notifications"));
					window.dispatchEvent(new CustomEvent("close-user-menu"));
				}
				return next;
			});
		};

		const handleQueryState = () => {
			window.dispatchEvent(
				new CustomEvent("calculator-state-change", { detail: { isOpen } })
			);
		};

		const handleClose = () => {
			setIsOpen(false);
		};

		window.addEventListener("toggle-calculator", handleToggleCalculator);
		window.addEventListener("query-calculator-state", handleQueryState);
		window.addEventListener("close-calculator", handleClose);
		return () => {
			window.removeEventListener("toggle-calculator", handleToggleCalculator);
			window.removeEventListener("query-calculator-state", handleQueryState);
			window.removeEventListener("close-calculator", handleClose);
		};
	}, [isOpen]);

	// Broadcast whenever isOpen state changes
	useEffect(() => {
		window.dispatchEvent(
			new CustomEvent("calculator-state-change", { detail: { isOpen } })
		);
	}, [isOpen]);

	// Close on click outside
	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			const target = event.target as HTMLElement;
			if (calcRef.current && !calcRef.current.contains(target)) {
				if (target.closest('[data-calculator-trigger="true"]')) {
					return;
				}
				setIsOpen(false);
			}
		};

		if (isOpen) {
			document.addEventListener("mousedown", handleClickOutside);
		}
		return () => {
			document.removeEventListener("mousedown", handleClickOutside);
		};
	}, [isOpen]);

	const handleNumber = useCallback((num: string) => {
		setDisplay((prev) => {
			if (prev === "0" || prev === "Error") return num;
			if (prev.length >= 16) return prev;
			return prev + num;
		});
		setPrevResult(null);
	}, []);

	const handleOperator = useCallback((op: string) => {
		setDisplay((prev) => {
			if (prev === "Error") return "0";
			const lastChar = prev.slice(-1);
			if (["+", "-", "×", "÷"].includes(lastChar)) {
				return prev.slice(0, -1) + op;
			}
			return prev + op;
		});
		setPrevResult(null);
	}, []);

	const handleDecimal = useCallback(() => {
		setDisplay((prev) => {
			if (prev === "Error") return "0.";
			const parts = prev.split(/[+\-×÷]/);
			const lastPart = parts[parts.length - 1];
			if (lastPart.includes(".")) return prev;
			return prev + ".";
		});
	}, []);

	const handleAddVAT = useCallback(() => {
		try {
			const expr = display.replace(/×/g, "*").replace(/÷/g, "/");
			const currentVal = Function(`"use strict"; return (${expr})`)();
			if (!isNaN(currentVal)) {
				const withVat = (currentVal * 1.13).toFixed(2);
				const cleaned = parseFloat(withVat).toString();
				setExpression(`${display} + 13% VAT =`);
				setDisplay(cleaned);
				setPrevResult(cleaned);
			}
		} catch {
			// ignore
		}
	}, [display]);

	const handleClear = useCallback(() => {
		setDisplay("0");
		setExpression("");
		setPrevResult(null);
	}, []);

	const handleBackspace = useCallback(() => {
		setDisplay((prev) => {
			if (prev.length <= 1 || prev === "Error") return "0";
			return prev.slice(0, -1);
		});
		setPrevResult(null);
	}, []);

	const handleEquals = useCallback(() => {
		if (display === "Error" || !display) return;
		try {
			// Clean expression: replace custom visual operators
			let sanitized = display.replace(/×/g, "*").replace(/÷/g, "/");
			// Remove trailing operator if user ended with + - * /
			sanitized = sanitized.replace(/[+\-*\/]$/, "");

			// Safely evaluate math expression without full eval scope
			// Only allow safe math tokens: numbers, operators, parens, decimal
			if (!/^[\d\s+\-*\/().]+$/.test(sanitized)) {
				setDisplay("Error");
				return;
			}

			// Evaluate
			const result = Function(`"use strict"; return (${sanitized})`)();

			if (result === undefined || isNaN(result) || !isFinite(result)) {
				setDisplay("Error");
				return;
			}

			// Format: limit decimals if long float
			let formattedResult: string;
			if (Number.isInteger(result)) {
				formattedResult = result.toString();
			} else {
				formattedResult = parseFloat(result.toFixed(6)).toString();
			}

			// Add to history
			const now = new Date();
			const timeStr = `${now.getHours().toString().padStart(2, "0")}:${now
				.getMinutes()
				.toString()
				.padStart(2, "0")}`;
			setHistory((prev) => [
				{
					id: Date.now().toString(),
					expression: display,
					result: formattedResult,
					timestamp: timeStr,
				},
				...prev.slice(0, 19), // Keep last 20
			]);

			setExpression(`${display} =`);
			setDisplay(formattedResult);
			setPrevResult(formattedResult);
		} catch {
			setDisplay("Error");
		}
	}, [display]);

	const handleCopy = () => {
		if (navigator?.clipboard && display && display !== "Error") {
			navigator.clipboard.writeText(display);
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		}
	};

	// Keyboard listener for hotkeys
	useEffect(() => {
		if (!isOpen) return;

		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key >= "0" && e.key <= "9") {
				handleNumber(e.key);
			} else if (e.key === "+") {
				handleOperator("+");
			} else if (e.key === "-") {
				handleOperator("-");
			} else if (e.key === "*") {
				handleOperator("×");
			} else if (e.key === "/") {
				e.preventDefault();
				handleOperator("÷");
			} else if (e.key === ".") {
				handleDecimal();
			} else if (e.key === "Enter" || e.key === "=") {
				e.preventDefault();
				handleEquals();
			} else if (e.key === "Backspace") {
				handleBackspace();
			} else if (e.key === "Escape") {
				setIsOpen(false);
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [
		isOpen,
		handleNumber,
		handleOperator,
		handleDecimal,
		handleEquals,
		handleBackspace,
		handleClear,
	]);

	const keypad = [
		{ label: "C", action: handleClear, type: "clear" },
		{ label: "+13% VAT", action: handleAddVAT, type: "quick" },
		{ label: "⌫", action: handleBackspace, type: "fn" },
		{ label: "÷", action: () => handleOperator("÷"), type: "op" },

		{ label: "7", action: () => handleNumber("7"), type: "num" },
		{ label: "8", action: () => handleNumber("8"), type: "num" },
		{ label: "9", action: () => handleNumber("9"), type: "num" },
		{ label: "×", action: () => handleOperator("×"), type: "op" },

		{ label: "4", action: () => handleNumber("4"), type: "num" },
		{ label: "5", action: () => handleNumber("5"), type: "num" },
		{ label: "6", action: () => handleNumber("6"), type: "num" },
		{ label: "-", action: () => handleOperator("-"), type: "op" },

		{ label: "1", action: () => handleNumber("1"), type: "num" },
		{ label: "2", action: () => handleNumber("2"), type: "num" },
		{ label: "3", action: () => handleNumber("3"), type: "num" },
		{ label: "+", action: () => handleOperator("+"), type: "op" },

		{ label: "00", action: () => handleNumber("00"), type: "num" },
		{ label: "0", action: () => handleNumber("0"), type: "num" },
		{ label: ".", action: handleDecimal, type: "num" },
		{ label: "=", action: handleEquals, type: "eq" },
	];

	const tabClass = (active: boolean) =>
		`flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
			active
				? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-700 dark:text-zinc-100"
				: "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
		}`;

	const iconBtnClass =
		"flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100";

	return (
		<>
			{isOpen && (
				<div
					ref={calcRef}
					className="fixed top-16 right-4 z-[150] flex max-h-[calc(100dvh-9rem)] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg animate-in fade-in zoom-in-95 duration-150 sm:right-6 sm:w-96 md:max-h-[calc(100dvh-5rem)] dark:border-zinc-800 dark:bg-zinc-900">
					{/* Header */}
					<div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-3 py-2 dark:border-zinc-800">
						<div className="flex items-center gap-0.5 rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
							<button
								type="button"
								onClick={() => setActiveTab("calc")}
								aria-pressed={activeTab === "calc"}
								className={tabClass(activeTab === "calc")}
							>
								Calculator
							</button>
							<button
								type="button"
								onClick={() => setActiveTab("history")}
								aria-pressed={activeTab === "history"}
								className={tabClass(activeTab === "history")}
							>
								History
								{history.length > 0 && (
									<span className="tabular-nums text-zinc-400">{history.length}</span>
								)}
							</button>
						</div>

						<div className="flex items-center gap-0.5">
							<button
								type="button"
								onClick={handleCopy}
								className={iconBtnClass}
								title="Copy result"
								aria-label="Copy result"
							>
								{copied ? (
									<Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
								) : (
									<Copy className="h-4 w-4" />
								)}
							</button>
							<button
								type="button"
								onClick={() => setIsOpen(false)}
								className={iconBtnClass}
								title="Close calculator"
								aria-label="Close calculator"
							>
								<X className="h-4 w-4" />
							</button>
						</div>
					</div>

					{activeTab === "history" ? (
						<div className="flex min-h-[340px] flex-col overflow-y-auto">
							{history.length === 0 ? (
								<div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
									<div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
										<History className="h-5 w-5" aria-hidden />
									</div>
									<p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">No calculations yet</p>
									<p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Results you calculate will show up here.</p>
								</div>
							) : (
								<>
									<div className="flex items-center justify-between px-4 pt-3 pb-1">
										<span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Tap a result to reuse it</span>
										<button
											type="button"
											onClick={() => setHistory([])}
											className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-rose-400"
										>
											<RotateCcw className="h-3.5 w-3.5" /> Clear
										</button>
									</div>
									<div className="divide-y divide-zinc-100 px-1 pb-1 dark:divide-zinc-800">
										{history.map((item) => (
											<button
												type="button"
												key={item.id}
												onClick={() => {
													setDisplay(item.result);
													setActiveTab("calc");
												}}
												className="block w-full rounded-md px-3 py-2.5 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
											>
												<div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
													<span className="truncate tabular-nums">{item.expression}</span>
													<span className="shrink-0">{item.timestamp}</span>
												</div>
												<div className="mt-0.5 text-right text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
													= {item.result}
												</div>
											</button>
										))}
									</div>
								</>
							)}
						</div>
					) : (
						<div className="space-y-3 overflow-y-auto p-3">
							{/* Display */}
							<div className="rounded-lg bg-zinc-50 px-3 py-2.5 text-right dark:bg-zinc-950/60">
								<div className="min-h-4 truncate text-xs text-zinc-500 tabular-nums select-none dark:text-zinc-400">
									{expression || "\u00a0"}
								</div>
								<div className="truncate text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
									{display}
								</div>
							</div>

							{/* Keypad */}
							<div className="grid grid-cols-4 gap-1.5 select-none">
								{keypad.map((key, i) => {
									const isOp = key.type === "op";
									const isEq = key.type === "eq";
									const isClear = key.type === "clear";
									const isQuick = key.type === "quick";
									const isFn = key.type === "fn";

									return (
										<button
											key={i}
											type="button"
											onClick={key.action}
											aria-label={key.label === "⌫" ? "Backspace" : undefined}
											className={`flex h-11 items-center justify-center rounded-lg font-medium tabular-nums transition-colors ${isQuick ? "text-xs" : isOp ? "text-base" : "text-sm"} ${
												isEq
													? "bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
													: isClear
													? "bg-zinc-100 text-rose-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-rose-400 dark:hover:bg-zinc-700"
													: isOp || isFn || isQuick
													? "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
													: "border border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
											}`}
										>
											{key.label === "⌫" ? <Delete className="h-4 w-4" /> : key.label}
										</button>
									);
								})}
							</div>
						</div>
					)}
				</div>
			)}
		</>
	);
}
