import React from "react";

interface PageLoadingStateProps {
	title?: string;
	subtitle?: string;
	className?: string;
}

const bar = "animate-pulse rounded bg-zinc-100 dark:bg-zinc-800";

/** Page-shaped skeleton: header, a row of stat tiles and two content blocks. */
export function PageLoadingState({
	title = "Loading",
	subtitle = "Updating balances and transactions",
	className = "",
}: PageLoadingStateProps) {
	return (
		<div
			role="status"
			aria-live="polite"
			aria-busy="true"
			className={`w-full space-y-6 ${className}`}>
			<span className="sr-only">
				{title}
				{subtitle ? `. ${subtitle}` : ""}
			</span>

			{/* Header */}
			<div className="space-y-2">
				<div className={`${bar} h-7 w-48`} />
				<div className={`${bar} h-4 w-72 max-w-full`} />
			</div>

			{/* Stat tiles */}
			<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
				{[0, 1, 2, 3].map((i) => (
					<div
						key={i}
						className="space-y-3 rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
						<div className={`${bar} h-3.5 w-20`} />
						<div className={`${bar} h-7 w-28`} />
					</div>
				))}
			</div>

			{/* Content */}
			<div className="grid gap-6 lg:grid-cols-3">
				<div className="space-y-4 rounded-xl border border-zinc-200 p-5 lg:col-span-2 dark:border-zinc-800">
					<div className={`${bar} h-4 w-32`} />
					<div className={`${bar} h-56 w-full rounded-lg`} />
				</div>
				<div className="space-y-4 rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
					<div className={`${bar} h-4 w-28`} />
					{[0, 1, 2, 3, 4].map((i) => (
						<div key={i} className="flex items-center justify-between gap-3">
							<div className={`${bar} h-4 w-32`} />
							<div className={`${bar} h-4 w-16`} />
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
