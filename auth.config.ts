import type { NextAuthConfig } from "next-auth";

export const authConfig = {
	secret:
		process.env.AUTH_SECRET ||
		process.env.NEXTAUTH_SECRET ||
		"bachat-secret-key-default-2026",
	session: { strategy: "jwt" },
	pages: {
		signIn: "/login",
	},
	providers: [],
	callbacks: {
		jwt({ token, user }) {
			if (user) {
				token.id = user.id;
				token.role = (user as any).role || "USER";
			}
			return token;
		},
		session({ session, token }) {
			if (session.user && token.id) {
				session.user.id = token.id as string;
				(session.user as any).role = (token.role as string) || "USER";
			}
			return session;
		},
	},
} satisfies NextAuthConfig;
