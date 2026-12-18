import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

const SPLITSER_BASE = "https://app.splitser.com/api";

function toFractionalNumber(value: any): number {
	if (typeof value === "number") return value;
	if (typeof value === "string") {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : 0;
	}
	if (!value || typeof value !== "object") return 0;
	if (typeof value.fractional === "number") return value.fractional;
	if (typeof value.amount === "object" && typeof value.amount.fractional === "number") {
		return value.amount.fractional;
	}
	if (typeof value.value === "number") return value.value;
	return 0;
}

function toCurrency(value: any, fallback = "NPR") {
	if (!value || typeof value !== "object") return fallback;
	return value.currency || value.amount?.currency || fallback;
}

function getListPayload(entry: any) {
	return entry?.list || entry;
}

function getMemberPayload(entry: any) {
	return entry?.member || entry;
}

function splitserHeaders(cookies: string) {
	return {
		accept: "application/json",
		"accept-language": "en",
		"accept-version": "11",
		"content-type": "application/json",
		"x-app-react": "true",
		"cache-control": "no-cache",
		cookie: cookies,
	};
}

async function splitserFetch(path: string, cookies: string) {
	const res = await fetch(`${SPLITSER_BASE}${path}`, {
		headers: splitserHeaders(cookies),
	});
	if (!res.ok) {
		throw new Error(`Splitser API ${path} failed: ${res.status}`);
	}
	return res.json();
}

export async function GET(req: Request) {
	try {
		const session = await getAuthSession(req);
		if (!session?.user?.id)
			return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

		const userId = session.user.id;
		const { searchParams } = new URL(req.url);
		const force = searchParams.get("force") === "true";

		const account = await prisma.splitserAccount.findFirst({
			where: { userId },
			orderBy: { created_at: "desc" },
		});

		if (!account) {
			return NextResponse.json({
				connected: false,
				message: "No Splitser account connected",
			});
		}

		// Return cached data if available and not forcing refresh
		if (!force && account.cachedData && account.lastSyncedAt) {
			const age = Date.now() - new Date(account.lastSyncedAt).getTime();
			if (age < 5 * 60 * 1000) {
				return NextResponse.json({
					connected: true,
					account: {
						id: account.id,
						email: account.email,
						splitserUserId: account.splitserUserId,
						fullName: account.fullName,
						avatarUrl: account.avatarUrl,
					},
					data: account.cachedData,
					lastSyncedAt: account.lastSyncedAt,
					cached: true,
				});
			}
		}

		const cookies = account.sessionCookies || "";

		// Re-authenticate if needed
		let activeCookies = cookies;
		if (account.password) {
			try {
				const loginRes = await fetch(`${SPLITSER_BASE}/users/sign_in`, {
					method: "POST",
					headers: {
						accept: "application/json",
						"accept-language": "en",
						"accept-version": "11",
						"content-type": "application/json",
						"x-app-react": "true",
						"cache-control": "no-cache",
					},
					body: JSON.stringify({
						user: { email: account.email, password: account.password },
					}),
				});
				if (loginRes.ok) {
					const setCookies = loginRes.headers.getSetCookie?.() || [];
					const freshCookies = setCookies
						.map((c: string) => c.split(";")[0])
						.join("; ");
					if (freshCookies) activeCookies = freshCookies;
				}
			} catch {
				// Fall through to use existing cookies
			}
		}

		// Fetch balances and lists in parallel
		const [balancesData, listsData] = await Promise.all([
			splitserFetch("/balances", activeCookies),
			splitserFetch("/lists?page=0&per_page=50", activeCookies),
		]);

		// Compute net balance from balances
		const balances = balancesData?.data || [];
		let totalNetBalance = 0;
		const balanceByList: Record<string, number> = {};
		for (const entry of balances) {
			const b = entry?.balance || entry;
			const fractional = toFractionalNumber(b?.amount || b);
			const amount = fractional / 100;
			totalNetBalance += amount;
			if (b?.list?.id) {
				balanceByList[b.list.id] = amount;
			}
		}

		// Process lists
		const rawLists = listsData?.data || [];
		const lists = await Promise.all(
			rawLists.map(async (entry: any) => {
				const list = getListPayload(entry);
				const listId = list?.id;
				if (!listId) return null;

				// Fetch members, settles, and balance for each list
				let members: any[] = [];
				let settles: any[] = [];
				let listBalances: any[] = [];
				let expenses: any[] = [];
				let currentMemberId: string | undefined;
				let currentMemberName: string | null = null;

				try {
					const [membersData, settlesData, balanceData, expensesData] =
						await Promise.all([
							splitserFetch(
								`/lists/${listId}/members?page=1&per_page=150&filter[member_set]=available`,
								activeCookies,
							),
							splitserFetch(
								`/lists/${listId}/settles?page=1&per_page=50&filter[commitments.participant]=${encodeURIComponent(account.splitserUserId || "")}&sort[created_at]=desc`,
								activeCookies,
							),
							splitserFetch(`/lists/${listId}/balance`, activeCookies),
							splitserFetch(
								`/lists/${listId}/list_items?page=1&per_page=250&sort[payed_on]=desc`,
								activeCookies,
							),
						]);

					members = (membersData?.data || []).map((m: any) => {
						const member = m.member || m;
						return {
							id: member.id,
							nickname: member.nickname,
							full_name: member.full_name,
							email: member.email,
							user_id: member.user_id,
							initials:
								member.avatar?.initials ||
								member.nickname?.substring(0, 2)?.toUpperCase(),
							avatar_url: member.avatar?.image?.small || null,
						};
					});
					const currentMember = members.find(
						(member: any) => member.user_id === account.splitserUserId,
					);
					currentMemberId = currentMember?.id;
					currentMemberName = currentMember?.nickname || currentMember?.full_name || null;

					const memberTotals = balanceData?.balance?.member_totals || [];
					for (const item of memberTotals) {
						const memberTotal = item?.member_total || item;
						const memberInfo = memberTotal?.member || memberTotal;
						const memberId = memberInfo?.id || memberTotal?.member_id;
						if (!memberId) continue;

						const found = members.find((m: any) => m.id === memberId);
						const target = found || {
							id: memberId,
							nickname: memberInfo?.nickname || "Unknown",
							full_name: memberInfo?.full_name || null,
							email: memberInfo?.email || null,
							user_id: memberInfo?.user_id || null,
							initials:
								memberInfo?.avatar?.initials ||
								(memberInfo?.nickname || "?")
									.substring(0, 2)
									.toUpperCase(),
							avatar_url: memberInfo?.avatar?.image?.small || null,
						};

						if (!found) members.push(target);

						target.expense_total = (memberTotal.expense_total?.fractional || 0) / 100;
						target.cost_total = (memberTotal.cost_total?.fractional || 0) / 100;
						target.payments_paid =
							(memberTotal.payments_paid_total?.fractional || 0) / 100;
						target.payments_received =
							(memberTotal.payments_received_total?.fractional || 0) / 100;
						target.balance = (memberTotal.balance_total?.fractional || 0) / 100;
					}
					members = members
						.filter(
							(member: any) =>
								typeof member.balance === "number" && member.balance !== 0,
						)
						.sort((a: any, b: any) => (b.balance || 0) - (a.balance || 0));

					// Process settles -> commitments
					const allCommitments: any[] = [];
					for (const s of settlesData?.data || []) {
						const settle = s.settle || s;
						for (const c of settle.commitments || []) {
							const commitment = c.commitment || c;
							const payerUserId = commitment.payer?.user?.id;
							const beneficiaryUserId = commitment.beneficiary?.user?.id;
							if (
								account.splitserUserId &&
								payerUserId !== account.splitserUserId &&
								beneficiaryUserId !== account.splitserUserId
							) {
								continue;
							}
							allCommitments.push({
								id: commitment.id,
								state: commitment.state,
								amount: (commitment.amount?.fractional || 0) / 100,
								currency: commitment.amount?.currency || list.currency || "NPR",
								payer: {
									nickname:
										commitment.payer?.member_instance?.nickname || "Unknown",
									user_id: payerUserId,
									member_id: commitment.payer?.member_instance?.member_id,
								},
								beneficiary: {
									nickname:
										commitment.beneficiary?.member_instance?.nickname ||
										"Unknown",
									user_id: beneficiaryUserId,
									member_id: commitment.beneficiary?.member_instance?.member_id,
								},
							});
						}
					}
					settles = allCommitments;

					listBalances = memberTotals;

					// Process expenses
					// Process expenses
					expenses = (expensesData?.data || [])
						.filter((entry: any) => entry.expense?.id)
						.map((entry: any) => {
							const item = entry.expense;

							const payer = members.find(
								(member: any) => member.id === item.payed_by_id,
							);

							return {
								id: item.id,
								name: item.description || item.name || "Expense",
								amount: (item.amount?.fractional || 0) / 100,
								currency: item.amount?.currency || list.currency || "NPR",

								payed_by_nickname:
									payer?.nickname ||
									item.payed_by?.member_instance?.nickname ||
									"Unknown",

								payed_by_id:
									item.payed_by_id ||
									item.payed_by?.member_instance?.member_id ||
									"",

								payed_on: item.payed_on || "",

								category_name:
									item.category?.sub_description ||
									item.category?.name ||
									null,

								icon: item.category?.icon || null,

								settled:
									item.status !== "active" ||
									Boolean(item.settle_id),

								shares: (item.shares || []).map(
									(shareEntry: any) => {
										const share = shareEntry.share || shareEntry;

										const member = members.find(
											(candidate: any) =>
												candidate.id === share.member_id,
										);

										return {
											member_nickname:
												member?.nickname || "Unknown",

											amount:
												(share.amount?.fractional || 0) / 100,
										};
									},
								),
							};
						});
				} catch (err: any) {
					console.error(
						`Error fetching details for list ${listId}:`,
						err.message,
					);
				}

				return {
					id: listId,
					name: list?.name || "Splitser list",
					currency: list?.currency || "NPR",
					image_url: list?.image?.image?.small || null,
					modified_at: list?.modified_at,
					members_count: members.length,
					current_member_id: currentMemberId || null,
					current_member_name: currentMemberName,
					my_balance: balanceByList[listId] || 0,
					members,
					settles,
					expenses,
				};
			}),
		);

		const validLists = lists.filter(Boolean) as any[];

		const cachedData = { lists: validLists, totalNetBalance };

		// Update DB
		await prisma.splitserAccount.update({
			where: { id: account.id },
			data: {
				sessionCookies: activeCookies,
				cachedData: cachedData as any,
				totalBalance: totalNetBalance,
				lastSyncedAt: new Date(),
			},
		});

		return NextResponse.json({
			connected: true,
			account: {
				id: account.id,
				email: account.email,
				splitserUserId: account.splitserUserId,
				fullName: account.fullName,
				avatarUrl: account.avatarUrl,
			},
			data: cachedData,
			lastSyncedAt: new Date().toISOString(),
			cached: false,
		});
	} catch (error: any) {
		console.error("Splitser API GET error:", error);
		return NextResponse.json({ error: error.message }, { status: 500 });
	}
}

export async function DELETE(req: Request) {
	try {
		const session = await getAuthSession(req);
		if (!session?.user?.id)
			return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

		const userId = session.user.id;

		await prisma.splitserAccount.deleteMany({ where: { userId } });

		return NextResponse.json({ success: true });
	} catch (error: any) {
		console.error("Splitser disconnect error:", error);
		return NextResponse.json({ error: error.message }, { status: 500 });
	}
}
