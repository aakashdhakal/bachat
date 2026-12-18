import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
	try {
		const session = await getAuthSession(req);
		if (!session?.user?.id)
			return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

		const userId = session.user.id;
		const { searchParams } = new URL(req.url);
		const accountId = searchParams.get("accountId");
		const forceSync = searchParams.get("force") === "true";

		let accounts = await prisma.meroShareAccount.findMany({
			where: { userId },
			orderBy: { created_at: "asc" },
		});

		if (accounts.length === 0) {
			return NextResponse.json({
				accounts: [],
				message: "No MeroShare accounts configured",
			});
		}

		const targetAccounts =
			accountId ? accounts.filter((a) => a.id === accountId) : accounts;

		const syncedAccounts = await Promise.all(
			targetAccounts.map(async (acc) => {
				try {
					const portfolioData = await fetchMeroSharePortfolio(
						acc.dpId,
						acc.username,
						acc.password,
					);
					if (portfolioData && !portfolioData.error) {
						const totalVal = Number(
							portfolioData.totalValueAsOfLastTransactionPrice || 0,
						);
						const updated = await prisma.meroShareAccount.update({
							where: { id: acc.id },
							data: {
								demat: portfolioData.demat || acc.demat,
								clientCode: portfolioData.clientCode || acc.clientCode,
								cachedPortfolio: portfolioData,
								totalValue: totalVal,
								lastSyncedAt: new Date(),
							},
						});
						return { ...updated, portfolio: portfolioData };
					}
					return {
						...acc,
						portfolio: acc.cachedPortfolio,
						error: portfolioData?.error,
					};
				} catch (err: any) {
					return { ...acc, portfolio: acc.cachedPortfolio, error: err.message };
				}
			}),
		);

		return NextResponse.json({
			accounts: searchParams.get('mobile') === '1' ? syncedAccounts.map(({password, pin, crn, ...account}) => account) : syncedAccounts,
			activeAccountId: accountId || (syncedAccounts[0]?.id ?? null),
		});
	} catch (error: any) {
		console.error("MeroShare API GET error:", error);
		return NextResponse.json({ error: error.message }, { status: 500 });
	}
}

export async function POST(req: Request) {
	try {
		const session = await getAuthSession(req);
		if (!session?.user?.id)
			return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

		const userId = session.user.id;
		const body = await req.json();
        if (body.id) {
            const existing = await prisma.meroShareAccount.findFirst({ where: { id: String(body.id), userId } });
            if (!existing) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
            if (!body.password) body.password = existing.password;
        }
		const {
			id,
			accountName,
			dpId,
			clientId,
			dpName,
			username,
			password,
			crn,
			pin,
			save = true,
		} = body;

		const targetDpId = Number(dpId || clientId);
		if (!targetDpId || !username || !password) {
			return NextResponse.json(
				{ error: "Missing MeroShare credentials (dpId, username, password)" },
				{ status: 400 },
			);
		}

		const portfolioData = await fetchMeroSharePortfolio(
			targetDpId,
			username,
			password,
		);
		if ((portfolioData as any).error) {
			return NextResponse.json(portfolioData, { status: 400 });
		}

		let savedAccount = null;
		if (save) {
			const totalVal = Number(
				(portfolioData as any).totalValueAsOfLastTransactionPrice || 0,
			);

			// Check for an existing account with the same dpId and username for this user if no id was provided
			let targetId = id;
			if (!targetId) {
				const existing = await prisma.meroShareAccount.findFirst({
					where: {
						userId,
						dpId: targetDpId,
						username: username.trim(),
					},
				});
				if (existing) {
					targetId = existing.id;
				} else {
					targetId = `ms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
				}
			}

			savedAccount = await prisma.meroShareAccount.upsert({
				where: { id: targetId },
				create: {
					id: targetId,
					userId,
					accountName: accountName || "My MeroShare",
					dpId: targetDpId,
					dpName: dpName || null,
					username: username.trim(),
					password: password.trim(),
					crn: crn || null,
					pin: pin || null,
					demat: (portfolioData as any).demat || null,
					clientCode: (portfolioData as any).clientCode || null,
					cachedPortfolio: portfolioData as any,
					totalValue: totalVal,
					lastSyncedAt: new Date(),
				},
				update: {
					accountName: accountName || undefined,
					dpId: targetDpId,
					dpName: dpName || undefined,
					username: username.trim(),
					password: password.trim(),
					crn: crn || undefined,
					pin: pin || undefined,
					demat: (portfolioData as any).demat || undefined,
					clientCode: (portfolioData as any).clientCode || undefined,
					cachedPortfolio: portfolioData as any,
					totalValue: totalVal,
					lastSyncedAt: new Date(),
				},
			});
		}

		return NextResponse.json({
			success: true,
			account: new URL(req.url).searchParams.get('mobile') === '1' && savedAccount ? (({ password, pin, crn, ...account }) => account)(savedAccount) : savedAccount,
			portfolio: portfolioData,
		});
	} catch (error: any) {
		console.error("MeroShare POST API error:", error);
		return NextResponse.json({ error: error.message }, { status: 500 });
	}
}

export async function DELETE(req: Request) {
	try {
		const session = await getAuthSession(req);
		if (!session?.user?.id)
			return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

		const { searchParams } = new URL(req.url);
		const id = searchParams.get("id");
		if (!id) {
			return NextResponse.json(
				{ error: "Account ID is required" },
				{ status: 400 },
			);
		}

		await prisma.meroShareAccount.delete({
			where: { id, userId: session.user.id },
		});

		return NextResponse.json({ success: true });
	} catch (error: any) {
		console.error("MeroShare DELETE API error:", error);
		return NextResponse.json({ error: error.message }, { status: 500 });
	}
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithRetry(
	url: string,
	options: RequestInit,
	maxRetries: number = 5,
): Promise<Response> {
	let lastError;
	for (let i = 0; i < maxRetries; i++) {
		try {
			const res = await fetch(url, options);
			if (res.ok) return res;
			lastError = new Error(`HTTP Error: ${res.status}`);
			await sleep(5000);
		} catch (e) {
			lastError = e;
			await sleep(5000);
		}
	}
	throw lastError;
}

async function fetchMeroSharePortfolio(
	clientId: number,
	username: string,
	password: string,
) {
	const commonHeaders = {
		Accept: "application/json, text/plain, */*",
		"Accept-Language": "en-US,en;q=0.9",
		"Cache-Control": "no-cache",
		Connection: "keep-alive",
		"Content-Type": "application/json",
		Origin: "https://meroshare.cdsc.com.np",
		Pragma: "no-cache",
		Referer: "https://meroshare.cdsc.com.np/",
		"User-Agent":
			"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36",
	};

	// Step 1: Auth
	const authPayload = { clientId, username, password };

	let authRes: Response;
	try {
		authRes = await fetchWithRetry(
			"https://webbackend.cdsc.com.np/api/meroShare/auth/",
			{
				method: "POST",
				headers: commonHeaders,
				body: JSON.stringify(authPayload),
			},
			5,
		);
	} catch (err: any) {
		return {
			error: "MeroShare login failed after retries",
			details: err.message,
		};
	}

	const token = authRes.headers.get("Authorization");
	if (!token) {
		return { error: "No authorization token returned by MeroShare" };
	}

	// Step 2: Own Detail
	let ownDetailRes: Response;
	try {
		ownDetailRes = await fetchWithRetry(
			"https://webbackend.cdsc.com.np/api/meroShare/ownDetail/",
			{
				headers: {
					...commonHeaders,
					Authorization: token,
				},
			},
			5,
		);
	} catch (err: any) {
		return {
			error: "Failed to fetch MeroShare details after retries",
			details: err.message,
		};
	}

	const ownDetail = await ownDetailRes.json();
	const demat = ownDetail.demat;
	const clientCode = ownDetail.clientCode;

	if (!demat || !clientCode) {
		return { error: "Could not extract demat or client code" };
	}

	// Step 3: My Portfolio
	const portfolioPayload = {
		sortBy: "script",
		demat: [demat],
		clientCode: clientCode,
		page: 1,
		size: 200,
		sortAsc: true,
	};

	let portfolioRes: Response;
	try {
		portfolioRes = await fetchWithRetry(
			"https://webbackend.cdsc.com.np/api/meroShareView/myPortfolio/",
			{
				method: "POST",
				headers: {
					...commonHeaders,
					Authorization: token,
				},
				body: JSON.stringify(portfolioPayload),
			},
			5,
		);
	} catch (err: any) {
		return {
			error: "Failed to fetch MeroShare portfolio after retries",
			details: err.message,
		};
	}

	const portfolioData = await portfolioRes.json();
	return {
		...portfolioData,
		demat,
		clientCode,
		profile: ownDetail,
	};
}

