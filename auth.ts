import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./lib/prisma";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";
import { verifyMfaToken } from "./lib/utils/mfa";

export const { handlers, signIn, signOut, auth } = NextAuth({
	...authConfig,
	adapter: PrismaAdapter(prisma),
	trustHost: true,
	providers: [
		Credentials({
			credentials: {
				email: { label: "Email", type: "email" },
				password: { label: "Password", type: "password" },
				totpCode: { label: "2FA Code", type: "text" },
			},
			authorize: async (credentials) => {
				const email = credentials.email as string | undefined;
				const password = credentials.password as string | undefined;
				const totpCode = credentials.totpCode as string | undefined;

				if (!email || !password) {
					throw new Error("Invalid credentials.");
				}

				const user = await prisma.user.findUnique({
					where: { email },
				});

				if (!user || !user.password) {
					throw new Error("Invalid credentials.");
				}

				const isPasswordValid = await bcrypt.compare(password, user.password);

				if (!isPasswordValid) {
					throw new Error("Invalid credentials.");
				}

				// Check 2FA if enabled on the user account
				if (user.twoFactorEnabled) {
					if (!totpCode) {
						throw new Error("MFA_REQUIRED");
					}
					const isTotpValid = verifyMfaToken(
						totpCode,
						user.twoFactorSecret || "",
					);
					if (!isTotpValid) {
						throw new Error("Invalid 2FA verification code.");
					}
				}

				return user;
			},
		}),
	],
	session: { strategy: "jwt" },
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
});
