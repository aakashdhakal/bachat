import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getAuthSession } from '@/lib/auth-helpers';
import { containsInsensitive } from "@/lib/db-provider";

const WORLDLINK_BASE_URL = "https://customerportal-api.worldlink.com.np/v1";

const HEADERS = {
	accept: "application/json, text/plain, */*",
	"accept-language": "en-US,en;q=0.8",
	"cache-control": "no-cache",
	"content-type": "application/json",
	origin: "https://customer-portal.worldlink.com.np",
	pragma: "no-cache",
	referer: "https://customer-portal.worldlink.com.np/",
	"user-agent":
		"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36",
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function POST(request: Request) {
	try {
		const session = await getAuthSession(request);
		if (!session?.user?.id) {
			return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
		}

		let { username, password, billId } = await request.json().catch(() => ({}));

		if (!username || !password) {
			const wlBill = billId
				? await prisma.bill.findFirst({ where: { id: billId, userId: session.user.id } })
				: await prisma.bill.findFirst({
					where: {
						userId: session.user.id,
						OR: [
							{ type: "worldlink" },
							{ provider: containsInsensitive("worldlink") },
							{ name: containsInsensitive("worldlink") },
						],
					},
				});
			if (wlBill?.credentials) {
				const creds = wlBill.credentials as any;
				username = username || creds.username;
				password = password || creds.password;
			}
		}

		if (!username || !password) {
			return NextResponse.json(
				{ error: "WorldLink credentials not provided in request." },
				{ status: 400 },
			);
		}

		// 2. Login to get token with retries and sleep between attempts
		let token = "";
		let lastLoginError = "Failed to authenticate with WorldLink.";
		const maxRetries = 3;
		const delayMs = 1500; // Sleep 1.5 seconds between retry attempts

		for (let attempt = 1; attempt <= maxRetries; attempt++) {
			if (attempt > 1) {
				await sleep(delayMs);
			}

			const deviceId = Math.floor(Math.random() * 90000) + 10000; // 10000–99999

			try {
				const loginRes = await fetch(`${WORLDLINK_BASE_URL}/auth/login`, {
					method: "POST",
					headers: { ...HEADERS },
					body: JSON.stringify({
						username,
						password,
						device_id: deviceId,
					}),
				});

				const loginText = await loginRes.text();
				let loginData: any = {};
				try {
					loginData = JSON.parse(loginText);
				} catch (e) {
					loginData = { error: true, message: loginText };
				}

				if (loginRes.ok && !loginData.error && loginData.response?.access_token) {
					token = loginData.response.access_token;
					break;
				} else {
					lastLoginError = loginData.message || loginData.error || `WorldLink login failed with status ${loginRes.status}`;
				}
			} catch (err: any) {
				lastLoginError = err.message || "Network error during WorldLink authentication.";
			}
		}

		if (!token) {
			return NextResponse.json(
				{ error: lastLoginError },
				{ status: 401 },
			);
		}

		const authHeaders = { ...HEADERS, authorization: `Bearer ${token}` };

		// 3. Fetch Subscription Details and Transactions concurrently with retry & sleep
		let subscriptionData: any = null;
		let transactionsData: any = null;
		let lastFetchError = "";

		for (let attempt = 1; attempt <= maxRetries; attempt++) {
			if (attempt > 1) {
				await sleep(delayMs);
			}

			try {
				const [subscriptionRes, transactionsRes] = await Promise.all([
					fetch(`${WORLDLINK_BASE_URL}/customer/internet_subscription`, {
						headers: authHeaders,
					}),
					fetch(`${WORLDLINK_BASE_URL}/customer/all_transactions`, {
						headers: authHeaders,
					}),
				]);

				const subText = await subscriptionRes.text();
				const txText = await transactionsRes.text();

				try {
					subscriptionData = JSON.parse(subText);
				} catch (e) {
					subscriptionData = null;
				}

				try {
					transactionsData = JSON.parse(txText);
				} catch (e) {
					transactionsData = null;
				}

				if (subscriptionRes.ok && subscriptionData && !subscriptionData.error) {
					break;
				} else {
					lastFetchError = subscriptionData?.message || "Failed to fetch subscription details.";
				}
			} catch (err: any) {
				lastFetchError = err.message || "Network error while fetching WorldLink details.";
			}
		}

		if (!subscriptionData || subscriptionData.error) {
			return NextResponse.json(
				{ error: lastFetchError || "Failed to fetch subscription." },
				{ status: 500 },
			);
		}

		return NextResponse.json({
			success: true,
			username,
			subscription: subscriptionData.response,
			transactions: transactionsData?.response || [],
		});
	} catch (err: any) {
		console.error("WorldLink API Error:", err);
		return NextResponse.json({ error: err.message }, { status: 500 });
	}
}

