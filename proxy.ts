import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

const { auth } = NextAuth(authConfig);

export const proxy = auth((req) => {
	const isLoggedIn = !!req.auth;
	const pathname = req.nextUrl.pathname;

	// Bypass auth checks for static assets, logos, health checks, and public images
	if (
		pathname.startsWith("/health") ||
		pathname.startsWith("/logos") ||
		pathname.startsWith("/logo") ||
		pathname.endsWith(".svg") ||
		pathname.endsWith(".png") ||
		pathname.endsWith(".jpg") ||
		pathname.endsWith(".webp") ||
		pathname.endsWith(".ico")
	) {
		return null;
	}

	const isAuthPage =
		pathname.startsWith("/auth") ||
		pathname.startsWith("/login") ||
		pathname.startsWith("/signup");

	if (isAuthPage) {
		if (isLoggedIn) {
			return Response.redirect(new URL("/", req.nextUrl));
		}
		return null;
	}

	if (!isLoggedIn) {
		return Response.redirect(new URL("/login", req.nextUrl));
	}

	return null;
});

export const config = {
	matcher: [
		"/((?!api|health|_next/static|_next/image|favicon.ico|logo.svg|logo-for-dark.svg|logos|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
	],
};
