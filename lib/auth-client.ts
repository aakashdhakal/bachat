import { signOut } from "next-auth/react";

/**
 * List of known session and CSRF cookie names used by NextAuth / Auth.js.
 */
const AUTH_COOKIE_NAMES = [
	"authjs.session-token",
	"__Secure-authjs.session-token",
	"next-auth.session-token",
	"__Secure-next-auth.session-token",
	"authjs.csrf-token",
	"__Host-authjs.csrf-token",
	"next-auth.csrf-token",
	"__Host-next-auth.csrf-token",
	"authjs.callback-url",
	"__Secure-authjs.callback-url",
	"next-auth.callback-url",
	"__Secure-next-auth.callback-url",
	"authjs.pkce.code_verifier",
	"__Secure-authjs.pkce.code_verifier",
];

/**
 * Manually deletes all known auth cookies from the browser to ensure the session
 * is completely purged even if the backend endpoint fails.
 */
export function clearAuthCookies(): void {
	if (typeof document === "undefined") return;

	const domainParts = window.location.hostname.split(".");
	const domains: string[] = ["", window.location.hostname];

	// Generate subdomains if applicable
	for (let i = 0; i < domainParts.length - 1; i++) {
		domains.push(`.${domainParts.slice(i).join(".")}`);
	}

	const paths = ["/", "/api", "/api/auth"];

	for (const name of AUTH_COOKIE_NAMES) {
		for (const path of paths) {
			for (const domain of domains) {
				const domainAttr = domain ? `; domain=${domain}` : "";
				document.cookie = `${name}=; path=${path}${domainAttr}; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
				document.cookie = `${name}=; path=${path}${domainAttr}; expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure; SameSite=Lax`;
			}
		}
	}
}

/**
 * Safely signs out the user.
 * Tries NextAuth's `signOut()` first, and guarantees client cookie clearing
 * and hard redirect to `/login` even if NextAuth throws an error or fails.
 */
export async function safeSignOut(redirectUrl: string = "/login"): Promise<void> {
	try {
		// Attempt standard NextAuth signOut without automatic window navigation
		await signOut({ redirect: false });
	} catch (error) {
		console.warn("[safeSignOut] NextAuth signOut encountered an error, falling back to manual cleanup:", error);
	} finally {
		// Always clear client auth cookies
		clearAuthCookies();

		// Optional: clear local session-related storage if any
		try {
			if (typeof localStorage !== "undefined") {
				// Don't wipe app user preferences like theme, but wipe any temporary session tokens if present
				localStorage.removeItem("authjs.session-token");
				localStorage.removeItem("next-auth.session-token");
			}
		} catch (e) {
			// Ignore localStorage errors
		}

		// Perform hard navigation to ensure full app state and React context reset
		if (typeof window !== "undefined") {
			window.location.href = redirectUrl;
		}
	}
}
