"use client";

import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalErrorRoot({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	return (
		<html lang="en" className="dark">
			<body className="flex min-h-screen items-center justify-center bg-zinc-950 p-6 font-sans text-zinc-100 antialiased">
				<div className="w-full max-w-md text-center">
					<div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/10 text-rose-400">
						<AlertTriangle className="h-5 w-5" aria-hidden />
					</div>

					<h1 className="text-xl font-semibold text-zinc-100">
						Bachat ran into a problem
					</h1>
					<p className="mt-2 text-sm text-zinc-400">
						Something went wrong while loading the app. Reload to try again.
					</p>

					<button
						type="button"
						onClick={() => reset()}
						className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-500 px-4 text-sm font-medium text-emerald-950 transition-colors hover:bg-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 outline-none">
						<RefreshCw className="h-4 w-4" />
						Reload
					</button>
				</div>
			</body>
		</html>
	);
}
