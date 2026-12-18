"use client";

import React, {
	createContext,
	useContext,
	useEffect,
	useState,
	useCallback,
} from "react";

type Theme = "dark" | "light" | "system";

interface ThemeContextType {
	theme: Theme;
	resolvedTheme: "dark" | "light";
	setTheme: (theme: Theme) => void;
	toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/**
 * Temporarily disables CSS transitions on all elements so that during a theme change,
 * elements with random transition durations/properties do not transition asynchronously or lag behind.
 */
function disableTransitionsTemporarily() {
	if (typeof document === "undefined") return () => {};

	const css = document.createElement("style");
	css.setAttribute("type", "text/css");
	css.setAttribute("data-theme-transition-suppress", "true");
	css.appendChild(
		document.createTextNode(
			"*, *::before, *::after { -webkit-transition: none !important; -moz-transition: none !important; -o-transition: none !important; -ms-transition: none !important; transition: none !important; }"
		)
	);
	document.head.appendChild(css);

	return () => {
		// Force reflow
		void window.getComputedStyle(document.documentElement).opacity;
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				if (css.parentNode) {
					css.parentNode.removeChild(css);
				}
			});
		});
	};
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
	const [theme, setThemeState] = useState<Theme>("dark");
	const [resolvedTheme, setResolvedTheme] = useState<"dark" | "light">("dark");
	const [mounted, setMounted] = useState(false);

	const applyThemeToDOM = useCallback(
		(targetTheme: Theme, animate = true) => {
			if (typeof window === "undefined") return;

			const root = document.documentElement;
			let effective: "dark" | "light" = "dark";

			if (targetTheme === "system") {
				const systemDark = window.matchMedia(
					"(prefers-color-scheme: dark)"
				).matches;
				effective = systemDark ? "dark" : "light";
			} else {
				effective = targetTheme;
			}

			setResolvedTheme(effective);

			const updateDOM = () => {
				if (effective === "dark") {
					root.classList.add("dark");
					root.style.colorScheme = "dark";
				} else {
					root.classList.remove("dark");
					root.style.colorScheme = "light";
				}
			};

			try {
				localStorage.setItem("bachat-theme", targetTheme);
				document.cookie = `bachat-theme=${targetTheme}; path=/; max-age=31536000; SameSite=Lax`;
			} catch (e) {}

			if (!animate) {
				updateDOM();
				return;
			}

			const isReducedMotion = window.matchMedia(
				"(prefers-reduced-motion: reduce)"
			).matches;

			// If View Transitions API is available and user doesn't prefer reduced motion,
			// trigger a hardware-accelerated, full-page synchronized crossfade!
			if (
				typeof document !== "undefined" &&
				"startViewTransition" in document &&
				!isReducedMotion
			) {
				const cleanupTransitions = disableTransitionsTemporarily();
				try {
					const transition = (document as any).startViewTransition(() => {
						updateDOM();
					});
					transition.ready?.catch(() => {});
					transition.finished
						?.catch(() => {
							// Ignored: Occurs intentionally if the transition was aborted by another rapid toggle
						})
						.finally(() => {
							cleanupTransitions();
						});
				} catch (err) {
					cleanupTransitions();
					updateDOM();
				}
			} else {
				// Clean, instant transition without mismatched lagging elements
				const cleanupTransitions = disableTransitionsTemporarily();
				updateDOM();
				cleanupTransitions();
			}
		},
		[]
	);

	useEffect(() => {
		try {
			const savedTheme =
				(localStorage.getItem("bachat-theme") as Theme) || "dark";
			setThemeState(savedTheme);
			applyThemeToDOM(savedTheme, false);
		} catch (e) {}
		setMounted(true);
	}, [applyThemeToDOM]);

	// Listen to system preference changes if in system mode
	useEffect(() => {
		if (theme !== "system") return;

		const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
		const handleChange = () => {
			applyThemeToDOM("system", true);
		};

		mediaQuery.addEventListener("change", handleChange);
		return () => mediaQuery.removeEventListener("change", handleChange);
	}, [theme, applyThemeToDOM]);

	const setTheme = useCallback(
		(newTheme: Theme) => {
			setThemeState(newTheme);
			applyThemeToDOM(newTheme, true);
		},
		[applyThemeToDOM]
	);

	const toggleTheme = useCallback(() => {
		setThemeState((prev) => {
			const currentEffective =
				prev === "system" ?
					window.matchMedia("(prefers-color-scheme: dark)").matches ?
						"dark"
					:	"light"
				:	prev;
			const next = currentEffective === "dark" ? "light" : "dark";
			applyThemeToDOM(next, true);
			return next;
		});
	}, [applyThemeToDOM]);

	return (
		<ThemeContext.Provider
			value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
			{children}
		</ThemeContext.Provider>
	);
}

export function useTheme() {
	const context = useContext(ThemeContext);
	if (!context) {
		throw new Error("useTheme must be used within a ThemeProvider");
	}
	return context;
}
