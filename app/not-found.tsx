import React from "react";
import Link from "next/link";
import { SearchX } from "lucide-react";

export const metadata = {
	title: "Page not found | Bachat",
	description: "The page you are looking for does not exist.",
};

export default function NotFound() {
	return (
		<div className="flex min-h-screen w-full flex-col items-center justify-center bg-background p-6 text-center text-foreground">
			<div className="w-full max-w-md">
				<div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
					<SearchX className="h-5 w-5" aria-hidden />
				</div>

				<p className="text-sm text-zinc-500 dark:text-zinc-400">Error 404</p>
				<h1 className="mt-1 text-xl font-semibold text-zinc-900 dark:text-zinc-100">
					Page not found
				</h1>
				<p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
					The page you&apos;re looking for doesn&apos;t exist or has moved.
				</p>

				<Link
					href="/"
					className="mt-6 inline-flex h-10 items-center rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white transition-colors outline-none hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus-visible:ring-offset-2 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400">
					Go to dashboard
				</Link>
			</div>
		</div>
	);
}
