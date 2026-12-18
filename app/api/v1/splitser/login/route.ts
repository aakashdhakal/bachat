import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

const SPLITSER_BASE = "https://app.splitser.com/api";
const SPLITSER_HEADERS = {
	accept: "application/json",
	"accept-language": "en",
	"accept-version": "11",
	"content-type": "application/json",
	"x-app-react": "true",
	"cache-control": "no-cache",
};

export async function POST(req: Request) {
	try {
		const session = await getAuthSession(req);
		if (!session?.user?.id)
			return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

		const userId = session.user.id;
		const { email, password } = await req.json();

		if (!email || !password) {
			return NextResponse.json(
				{ error: "Email and password are required" },
				{ status: 400 },
			);
		}

		// Sign in to Splitser
		const loginRes = await fetch(`${SPLITSER_BASE}/users/sign_in`, {
			method: "POST",
			headers: SPLITSER_HEADERS,
			body: JSON.stringify({ user: { email, password } }),
		});

		if (!loginRes.ok) {
			const errBody = await loginRes.text();
			return NextResponse.json(
				{ error: `Splitser login failed: ${loginRes.status} ${errBody}` },
				{ status: 401 },
			);
		}

		// Extract session cookies
		const setCookies = loginRes.headers.getSetCookie?.() || [];
		const cookieStr = setCookies
			.map((c: string) => c.split(";")[0])
			.join("; ");

		const data = await loginRes.json();
		const currentUser = data.current_user;

		if (!currentUser?.id) {
			return NextResponse.json(
				{ error: "Login succeeded but no user data returned" },
				{ status: 500 },
			);
		}

		const fullName =
			[currentUser.first_name, currentUser.last_name]
				.filter(Boolean)
				.join(" ")
				.trim() || email;
		const avatarUrl = currentUser.avatar?.image?.medium || null;

		// Save or update in DB
		const existing = await prisma.splitserAccount.findFirst({
			where: { userId, email },
		});

		let account;
		if (existing) {
			account = await prisma.splitserAccount.update({
				where: { id: existing.id },
				data: {
					password,
					sessionCookies: cookieStr,
					splitserUserId: currentUser.id,
					fullName,
					avatarUrl,
					lastSyncedAt: new Date(),
				},
			});
		} else {
			account = await prisma.splitserAccount.create({
				data: {
					userId,
					email,
					password,
					sessionCookies: cookieStr,
					splitserUserId: currentUser.id,
					fullName,
					avatarUrl,
					lastSyncedAt: new Date(),
				},
			});
		}

		return NextResponse.json({
			success: true,
			account: {
				id: account.id,
				email: account.email,
				splitserUserId: account.splitserUserId,
				fullName: account.fullName,
				avatarUrl: account.avatarUrl,
			},
		});
	} catch (error: any) {
		console.error("Splitser login error:", error);
		return NextResponse.json({ error: error.message }, { status: 500 });
	}
}
