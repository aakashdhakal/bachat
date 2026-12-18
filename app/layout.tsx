import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { BudgetProvider } from "@/lib/context/BudgetContext";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Toaster } from "@/components/ui/toast";
import { NextAuthProvider } from "./providers";
import FloatingCalculator from "@/components/FloatingCalculator";
import Script from "next/script";

// One UI family (Inter, with tabular figures for money); mono only for IDs and codes.
const inter = Inter({
	subsets: ["latin"],
	variable: "--font-inter",
});
const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
});

export const metadata: Metadata = {
	title: "Bachat - Budget & Expense OS",
	description:
		"Modern budget management, expense tracking, and mobile-ready financial control app.",
};

import { cookies } from "next/headers";
import { SidebarProvider } from "@/lib/context/SidebarContext";

export default async function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	const cookieStore = await cookies();
	const defaultCollapsed =
		cookieStore.get("bachat-sidebar-collapsed")?.value === "true";

	return (
		<html
			lang="en"
			suppressHydrationWarning
			className={cn(
				"h-full",
				"antialiased",
				"font-sans",
				inter.variable,
				geistMono.variable,
			)}>
			<head>
				<Script
					id="bachat-theme-init"
					strategy="beforeInteractive"
					dangerouslySetInnerHTML={{
						__html: `
							try {
								var savedTheme = localStorage.getItem('bachat-theme') || 'dark';
								var isDark = savedTheme === 'dark' || (savedTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
								if (isDark) {
									document.documentElement.classList.add('dark');
									document.documentElement.style.colorScheme = 'dark';
								} else {
									document.documentElement.classList.remove('dark');
									document.documentElement.style.colorScheme = 'light';
								}
								var savedSidebar = localStorage.getItem('bachat-sidebar-collapsed');
								if (savedSidebar === 'true') {
									document.cookie = 'bachat-sidebar-collapsed=true; path=/; max-age=31536000; SameSite=Lax';
								}
							} catch (e) {}
						`,
					}}
				/>
			</head>
			<body
				suppressHydrationWarning
				className="min-h-full flex flex-col bg-background text-foreground selection:bg-emerald-500/30">
				<NextAuthProvider>
					<ThemeProvider>
						<BudgetProvider>
							<SidebarProvider defaultCollapsed={defaultCollapsed}>
								{children}
								<Toaster />
								<FloatingCalculator />
							</SidebarProvider>
						</BudgetProvider>
					</ThemeProvider>
				</NextAuthProvider>
			</body>
		</html>
	);
}
