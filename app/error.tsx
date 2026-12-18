"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorProps {
	error: Error & { digest?: string };
	reset: () => void;
}

export default function GlobalError({ error, reset }: ErrorProps) {
	const [showDetails, setShowDetails] = useState(false);

	useEffect(() => {
		// Log the error to console or error tracking service
		console.error("App boundary error caught:", error);
	}, [error]);

	return (
		<div className="flex min-h-screen w-full flex-col items-center justify-center bg-background p-6 text-foreground">
			<div className="w-full max-w-md text-center">
				<div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
					<AlertTriangle className="h-5 w-5" aria-hidden />
				</div>

				<h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
					Something went wrong
				</h1>
				<p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
					This page couldn&apos;t load. Try again, or{" "}
					<Link
						href="/"
						className="font-medium text-emerald-700 hover:underline underline-offset-4 dark:text-emerald-400">
						go to the dashboard
					</Link>
					.
				</p>

				<Button type="button" onClick={() => reset()} className="mt-6">
					<RefreshCw />
					Try again
				</Button>

				<div className="mt-8 text-left">
					<button
						type="button"
						onClick={() => setShowDetails((prev) => !prev)}
						aria-expanded={showDetails}
						className="mx-auto block text-xs text-zinc-500 hover:text-zinc-900 hover:underline underline-offset-4 dark:text-zinc-400 dark:hover:text-zinc-100">
						{showDetails ? "Hide details" : "Show details"}
					</button>

					{showDetails && (
						<div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto break-all rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
							<p className="font-medium text-rose-600 dark:text-rose-400">
								{error?.message || "Unknown error"}
							</p>
							{error?.digest && (
								<p className="text-zinc-500">
									Digest: <span className="font-code">{error.digest}</span>
								</p>
							)}
							{error?.stack && (
								<pre className="font-code whitespace-pre-wrap pt-1 text-xs text-zinc-500">
									{error.stack}
								</pre>
							)}
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
