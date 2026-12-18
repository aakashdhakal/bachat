"use client";

import React, {
	createContext,
	useContext,
	useState,
	useEffect,
	useCallback,
} from "react";

const SIDEBAR_COLLAPSED_KEY = "bachat-sidebar-collapsed";

interface SidebarContextType {
	collapsed: boolean;
	toggleCollapsed: () => void;
	setCollapsed: (value: boolean) => void;
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export function SidebarProvider({
	children,
	defaultCollapsed = false,
}: {
	children: React.ReactNode;
	defaultCollapsed?: boolean;
}) {
	const [collapsed, setCollapsedState] = useState(defaultCollapsed);

	useEffect(() => {
		try {
			const stored = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
			if (stored !== null) {
				const isStoredCollapsed = stored === "true";
				setCollapsedState(isStoredCollapsed);
				document.cookie = `${SIDEBAR_COLLAPSED_KEY}=${isStoredCollapsed}; path=/; max-age=31536000; SameSite=Lax`;
			}
		} catch (e) {}
	}, []);

	const setCollapsed = useCallback((value: boolean) => {
		setCollapsedState(value);
		try {
			localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(value));
			document.cookie = `${SIDEBAR_COLLAPSED_KEY}=${value}; path=/; max-age=31536000; SameSite=Lax`;
		} catch (e) {}
	}, []);

	const toggleCollapsed = useCallback(() => {
		setCollapsedState((prev) => {
			const next = !prev;
			try {
				localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
				document.cookie = `${SIDEBAR_COLLAPSED_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
			} catch (e) {}
			return next;
		});
	}, []);

	return (
		<SidebarContext.Provider
			value={{ collapsed, toggleCollapsed, setCollapsed }}>
			{children}
		</SidebarContext.Provider>
	);
}

export function useSidebar() {
	const context = useContext(SidebarContext);
	if (!context) {
		throw new Error("useSidebar must be used within a SidebarProvider");
	}
	return context;
}
