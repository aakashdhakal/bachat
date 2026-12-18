import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/auth-helpers";
import { STATIC_CATEGORIES } from "@/lib/constants";
import { mobileOverview } from '@/lib/server/mobile-read';
import { mobileMutation } from '@/lib/server/mobile-mutations';
import { mobileResponse } from '@/lib/server/mobile-response';
import {
	classifyBillType,
	titlesRelated,
	withinDays,
	isTransferTransaction,
} from "@/lib/txn-sync";
import {
	checkAndGenerateNotifications,
	confirmRecurringTransaction,
	declineRecurringTransaction,
	markNotificationAsRead,
	markAllNotificationsAsRead,
	deleteNotificationById,
} from "@/lib/server/notifications-service";

export async function GET(request: Request) {
	try {
		const session = await getAuthSession(request);
		if (!session?.user?.id) {
			return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
		}

		const userId = session.user.id;
        const params = new URL(request.url).searchParams;
        if (params.get('mobile') === '1') return mobileResponse(() => mobileOverview(userId, params));

		// Run automated check for unpaid bills and due recurring transactions
		await checkAndGenerateNotifications(userId).catch((err) => {
			console.error("[Sync Notification Check Error]:", err);
		});

		const [
			accounts,
			transactions,
			categories,
			budgets,
			savingsGoals,
			settings,
			bills,
			loans,
			meroShareAccounts,
			notifications,
			hideAmountSetting,
		] = await Promise.all([
			prisma.financialAccount.findMany({
				where: { userId },
				orderBy: { created_at: "asc" },
			}),
			prisma.transaction.findMany({
				where: { userId, status: { not: "declined" } },
				orderBy: { date: "desc" },
			}),
			prisma.category.findMany({ orderBy: { id: "asc" } }),
			prisma.budget.findMany({ where: { userId } }),
			prisma.savingsGoal.findMany({ where: { userId } }),
			prisma.userSettings.findUnique({ where: { userId } }),
			prisma.bill.findMany({
				where: { userId },
				orderBy: { created_at: "desc" },
			}),
			prisma.loan ?
				prisma.loan.findMany({
					where: { userId },
					orderBy: { created_at: "desc" },
				})
			:	Promise.resolve([]),
			prisma.meroShareAccount.findMany({
				where: { userId },
				orderBy: { created_at: "asc" },
			}),
			prisma.notification.findMany({
				where: { userId, status: { not: "archived" } },
				orderBy: { created_at: "desc" },
				take: 50,
			}),
			prisma.systemSetting
				.findUnique({ where: { key: `user:${userId}:hide_amount` } })
				.catch(() => null),
		]);

		const formattedBills = bills.map((b) => ({
			...b,
			logo: (b.credentials as any)?.logo || undefined,
		}));

		const mergedSettings =
			settings || hideAmountSetting
				? {
						currency: settings?.currency || "NPR",
						dateSystem: settings?.dateSystem || "BS",
						...(settings || {}),
						...(hideAmountSetting
							? { isAmountHidden: hideAmountSetting.value === "true" }
							: {}),
					}
				: null;

		return NextResponse.json({
			accounts,
			transactions,
			categories,
			budgets,
			savingsGoals,
			settings: mergedSettings,
			bills: formattedBills,
			loans,
			meroShareAccounts,
			notifications,
		});
	} catch (err: any) {
		return NextResponse.json({ error: err.message }, { status: 500 });
	}
}

export async function POST(request: Request) {
	try {
		const session = await getAuthSession(request);
		if (!session?.user?.id) {
			return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
		}
		const userId = session.user.id;

		const { action, payload } = await request.json();
        if (new URL(request.url).searchParams.get('mobile') === '1') return mobileResponse(() => mobileMutation(userId, action, payload));

		switch (action) {
			case "upsertAccount": {
				const accId = payload.id || "acc-" + Date.now();
				const existingAcc = await prisma.financialAccount.findUnique({
					where: { id: accId },
				});
				if (existingAcc) {
					const updateData: any = {};
					if (payload.name !== undefined) updateData.name = payload.name;
					if (payload.type !== undefined) updateData.type = payload.type;
					if (payload.balance !== undefined) updateData.balance = Number(payload.balance);
					if (payload.currency !== undefined) updateData.currency = payload.currency;
					if (payload.color !== undefined) updateData.color = payload.color;
					if (payload.icon !== undefined) updateData.icon = payload.icon;
					if (payload.account_number !== undefined) updateData.account_number = payload.account_number;
					if (payload.provider !== undefined) updateData.provider = payload.provider;
					if (payload.token !== undefined) updateData.token = payload.token;
					if (payload.deviceId !== undefined) updateData.deviceId = payload.deviceId;
					if (payload.idx !== undefined) updateData.idx = payload.idx;
					if (payload.lastSyncedAt !== undefined) {
						updateData.lastSyncedAt = payload.lastSyncedAt ? new Date(payload.lastSyncedAt) : null;
					}
					if (payload.rawDetails !== undefined) updateData.rawDetails = payload.rawDetails;

					await prisma.financialAccount.update({
						where: { id: accId },
						data: updateData,
					});
				} else {
					await prisma.financialAccount.create({
						data: {
							id: accId,
							userId,
							name: payload.name || "Main Account",
							type: payload.type || "bank",
							balance: Number(payload.balance) || 0,
							currency: payload.currency || "NPR",
							color: payload.color || "#10b981",
							icon: payload.icon || "Building2",
							account_number: payload.account_number || null,
							provider: payload.provider || null,
							token: payload.token || null,
							deviceId: payload.deviceId || null,
							idx: payload.idx || null,
							lastSyncedAt: payload.lastSyncedAt ? new Date(payload.lastSyncedAt) : null,
							rawDetails: payload.rawDetails || null,
						},
					});
				}
				break;
			}
			case "deleteAccount":
				await prisma.financialAccount.delete({ where: { id: payload.id } });
				break;

			case "upsertTransaction": {
				let catId = payload.categoryId || payload.category_id;
				const accId = payload.accountId || payload.account_id;
				const txTitle = payload.title || "Expense";
				const isIncomingIncome = payload.type === "income";

				if (!catId) {
					if (!isIncomingIncome && isTransferTransaction(txTitle)) {
						catId = "cat-19";
					} else if (isIncomingIncome && isTransferTransaction(txTitle)) {
						catId = "cat-20";
					} else if (isIncomingIncome) {
						catId = "cat-income";
					}
				}

				if (catId) {
					const cat = await prisma.category.findUnique({
						where: { id: catId },
					});
					const staticMatch = STATIC_CATEGORIES.find((c) => c.id === catId);
					if (!cat) {
						await prisma.category.create({
							data: {
								id: catId,
								name:
									staticMatch ?
										staticMatch.name
									:	payload.category_name || (catId === "cat-19" || catId === "cat-20" ? "Transfer" : (isIncomingIncome ? "Income" : "General")),
								type:
									staticMatch ? staticMatch.type : payload.type || (isIncomingIncome ? "income" : "expense"),
								icon: staticMatch ? staticMatch.icon : (catId === "cat-19" || catId === "cat-20" ? "arrow-right-left" : "Tag"),
								color: staticMatch ? staticMatch.color : (catId === "cat-19" || catId === "cat-20" ? "#6366f1" : "#10b981"),
								is_default: Boolean(staticMatch),
							},
						});
					} else if (cat.name === "General" && staticMatch) {
						await prisma.category.update({
							where: { id: catId },
							data: {
								name: staticMatch.name,
								type: staticMatch.type,
								icon: staticMatch.icon,
								color: staticMatch.color,
							},
						});
					}
				}

				if (accId) {
					const acc = await prisma.financialAccount.findUnique({
						where: { id: accId },
					});
					if (!acc) {
						await prisma.financialAccount.create({
							data: {
								id: accId,
								userId,
								name: "Main Account",
								type: "bank",
								balance: 0,
								color: "#10b981",
								icon: "Building2",
							},
						});
					}
				}

				const isTransfer = !isIncomingIncome && isTransferTransaction(txTitle);
				const cleanTxData: any = {
					userId,
					title: txTitle,
					amount:
						typeof payload.amount === "number" ?
							payload.amount
						:	parseFloat(payload.amount) || 0,
					type: payload.type || (isIncomingIncome ? "income" : (isTransfer ? "transfer" : "expense")),
					categoryId: catId || "cat-1",
					accountId: accId || "acc-main",
					status: payload.status || "paid",
					date: payload.date || new Date().toISOString().split("T")[0],
					note: payload.note || "",
					vendor_name: payload.vendor_name || null,
					service_category: payload.service_category || null,
					merchant_txn_id: payload.merchant_txn_id || null,
					receipt_url: payload.receipt_url || null,
					bill_id: payload.bill_id || null,
					is_recurring: Boolean(payload.is_recurring),
					recurring_period: payload.recurring_period || null,
				};

				// If merchant_txn_id is present, check if already exists to prevent duplicate unique key error
				if (cleanTxData.merchant_txn_id) {
					const existingByMerchant = await prisma.transaction.findUnique({
						where: { merchant_txn_id: cleanTxData.merchant_txn_id },
					});
					if (existingByMerchant) {
						// Guard against cross-user merchant id collisions (the unique
						// index is global): never update another user's transaction.
						if (existingByMerchant.userId === userId) {
							// If this transaction was declined (e.g. suppressed conflict duplicate),
							// do not revive it back to active/paid when accounts refresh.
							if (existingByMerchant.status === "declined") {
								break;
							}
							await prisma.transaction.update({
								where: { id: existingByMerchant.id },
								data: cleanTxData,
							});
							break;
						}
						// Foreign owner: namespace the id so this user gets their own row.
						cleanTxData.merchant_txn_id = `${cleanTxData.merchant_txn_id}#${userId.slice(-6)}`;
					}

					// Check if this merchant_txn_id was already merged/reconciled into another transaction's note
					const alreadyReconciled = await prisma.transaction.findFirst({
						where: {
							userId,
							note: { contains: `[reconciled_ref:${cleanTxData.merchant_txn_id}]` },
						},
					});
					if (alreadyReconciled) {
						break;
					}
				}

				// Safety net for auto-synced statement rows without a usable
				// provider reference: reconcile with an existing ledger entry
				const txAmount = cleanTxData.amount;
				const txDate = cleanTxData.date;
				const incomingBillType = classifyBillType(
					`${txTitle} ${cleanTxData.vendor_name || ""}`,
				);
				if (payload.auto_sync_dedupe && accId && txAmount > 0) {
					const candidates = await prisma.transaction.findMany({
						where: {
							userId,
							...(incomingBillType ? {} : { accountId: accId }),
							amount: incomingBillType
								? { gte: Math.max(0, txAmount - 15), lte: txAmount + 15 }
								: { gte: txAmount - 0.01, lte: txAmount + 0.01 },
						},
					});
					const fuzzyMatch = candidates.find((cand) => {
						// 10-day window: wide enough for payment/posting date skew
						if (!withinDays(cand.date, txDate, 10)) return false;
						const candBillType = classifyBillType(
							`${cand.title} ${cand.vendor_name || ""}`,
						);
						const sameKind =
							(incomingBillType != null && candBillType === incomingBillType) ||
							titlesRelated(txTitle, cand.title) ||
							Boolean(cleanTxData.bill_id && cand.bill_id === cleanTxData.bill_id);
						return sameKind;
					});

					if (fuzzyMatch) {
						await prisma.transaction.update({
							where: { id: fuzzyMatch.id },
							data: {
								merchant_txn_id:
									cleanTxData.merchant_txn_id || fuzzyMatch.merchant_txn_id,
								bill_id: cleanTxData.bill_id || fuzzyMatch.bill_id,
								status: fuzzyMatch.status === "paid" ? "paid" : cleanTxData.status,
								note: fuzzyMatch.note || cleanTxData.note,
							},
						});
						break;
					}
				}

				const txId = payload.id || "tx-" + Date.now();
				await prisma.transaction.upsert({
					where: { id: txId },
					create: { ...cleanTxData, id: txId },
					update: cleanTxData,
				});
				break;
			}
			case "deleteTransaction":
				await prisma.transaction.deleteMany({ where: { id: payload.id, userId } });
				break;

			case "upsertCategory": {
				const cleanCat = {
					name: payload.name,
					type: payload.type || "expense",
					icon: payload.icon || "Tag",
					color: payload.color || "#10b981",
					is_default: Boolean(payload.is_default),
				};
				await prisma.category.upsert({
					where: { id: payload.id || "new" },
					create: { ...cleanCat, id: payload.id },
					update: cleanCat,
				});
				break;
			}
			case "deleteCategory":
				await prisma.category.delete({ where: { id: payload.id } });
				break;

			case "upsertBudget": {
				const catId = payload.categoryId || payload.category_id;
				if (catId) {
					const cat = await prisma.category.findUnique({
						where: { id: catId },
					});
					const staticMatch = STATIC_CATEGORIES.find((c) => c.id === catId);
					if (!cat) {
						await prisma.category.create({
							data: {
								id: catId,
								name: staticMatch ? staticMatch.name : "General",
								type: staticMatch ? staticMatch.type : "expense",
								icon: staticMatch ? staticMatch.icon : "Tag",
								color: staticMatch ? staticMatch.color : "#10b981",
								is_default: Boolean(staticMatch),
							},
						});
					} else if (cat.name === "General" && staticMatch) {
						await prisma.category.update({
							where: { id: catId },
							data: {
								name: staticMatch.name,
								type: staticMatch.type,
								icon: staticMatch.icon,
								color: staticMatch.color,
							},
						});
					}
				}
				const budgetData: any = {
					userId,
					amount_limit: Number(payload.amount_limit),
					period: payload.period || "monthly",
				};
				if (catId) budgetData.categoryId = catId;

				// Check if existing budget exists for this category & user or id
				const existingBudget = await prisma.budget.findFirst({
					where: {
						userId,
						...(catId ? { categoryId: catId } : { id: payload.id }),
					},
				});

				if (existingBudget) {
					await prisma.budget.update({
						where: { id: existingBudget.id },
						data: budgetData,
					});
				} else {
					await prisma.budget.create({
						data: {
							id: payload.id || "b-" + Date.now(),
							...budgetData,
						},
					});
				}
				break;
			}

			case "upsertSavingsGoal":
				await prisma.savingsGoal.upsert({
					where: { id: payload.id || "new" },
					create: { ...payload, userId },
					update: { ...payload, userId },
				});
				break;

			case "deleteSavingsGoal":
				await prisma.savingsGoal.delete({ where: { id: payload.id } });
				break;

			case "updateSettings": {
				const { isAmountHidden, ...userSettingsPayload } = payload || {};
				if (typeof isAmountHidden === "boolean") {
					await prisma.systemSetting.upsert({
						where: { key: `user:${userId}:hide_amount` },
						create: {
							key: `user:${userId}:hide_amount`,
							value: String(isAmountHidden),
						},
						update: { value: String(isAmountHidden) },
					});
				}
				if (Object.keys(userSettingsPayload).length > 0) {
					await prisma.userSettings.upsert({
						where: { userId },
						create: { ...userSettingsPayload, userId },
						update: { ...userSettingsPayload, userId },
					});
				}
				break;
			}

			case "upsertBill": {
				const { created_at, updated_at, logo, ...billPayload } = payload;
				let credentials = billPayload.credentials;
				const logoVal =
					logo ||
					(typeof credentials === "object" && credentials !== null
						? credentials.logo
						: undefined);
				if (logoVal) {
					credentials = {
						...(typeof credentials === "object" && credentials !== null
							? credentials
							: {}),
						logo: logoVal,
					};
				}

				let dueDate: Date | null = null;
				if (billPayload.dueDate) {
					try {
						const parsed = new Date(billPayload.dueDate);
						if (!isNaN(parsed.getTime())) dueDate = parsed;
					} catch (e) {}
				}

				let lastSyncedAt: Date | null = null;
				if (billPayload.lastSyncedAt) {
					try {
						const parsed = new Date(billPayload.lastSyncedAt);
						if (!isNaN(parsed.getTime())) lastSyncedAt = parsed;
					} catch (e) {}
				}

				let lastPaidDate: Date | null = null;
				if (billPayload.lastPaidDate) {
					try {
						const parsed = new Date(billPayload.lastPaidDate);
						if (!isNaN(parsed.getTime())) lastPaidDate = parsed;
					} catch (e) {}
				}

				let lastPaidAmount: number | null = null;
				if (
					billPayload.lastPaidAmount !== undefined &&
					billPayload.lastPaidAmount !== null
				) {
					const num = Number(billPayload.lastPaidAmount);
					if (!isNaN(num)) lastPaidAmount = num;
				}

				let amount: number | null = null;
				if (billPayload.amount !== undefined && billPayload.amount !== null) {
					const num = Number(billPayload.amount);
					if (!isNaN(num)) amount = num;
				}

				const billData = {
					name: billPayload.name || "Untitled Bill",
					customerName: billPayload.customerName || null,
					type: billPayload.type || "custom",
					provider: billPayload.provider || null,
					credentials: credentials || null,
					amount,
					dueDate,
					status: billPayload.status || "pending",
					lastSyncedAt,
					lastPaidDate,
					lastPaidAmount,
					lastPaidPeriod: billPayload.lastPaidPeriod || null,
					lastPaidTxnId: billPayload.lastPaidTxnId || null,
				};

				await prisma.bill.upsert({
					where: { id: billPayload.id || "new" },
					create: {
						id: billPayload.id || "bill-" + Date.now(),
						userId,
						...billData,
					},
					update: billData,
				});
				break;
			}

			case "deleteBill":
				await prisma.bill.deleteMany({ where: { id: payload.id, userId } });
				break;

			case "upsertLoan": {
				const { created_at, updated_at, ...loanPayload } = payload;
				const cleanLoanData = {
					direction: loanPayload.direction || "lent",
					person_name: loanPayload.person_name || "Contact",
					amount:
						typeof loanPayload.amount === "number" ?
							loanPayload.amount
						:	parseFloat(loanPayload.amount) || 0,
					balance:
						typeof loanPayload.balance === "number" ?
							loanPayload.balance
						:	parseFloat(loanPayload.balance) || 0,
					description: loanPayload.description || null,
					due_date: loanPayload.due_date || null,
					settled_date: loanPayload.settled_date || null,
					account_id: loanPayload.account_id || null,
					document_url: loanPayload.document_url || null,
					is_settled: Boolean(loanPayload.is_settled),
					userId,
				};

				if (prisma.loan) {
					await prisma.loan.upsert({
						where: { id: loanPayload.id || "new" },
						create: {
							id: loanPayload.id || "loan-" + Date.now(),
							...cleanLoanData,
						},
						update: cleanLoanData,
					});
				}
				break;
			}

			case "deleteLoan":
				if (prisma.loan) {
					await prisma.loan.delete({ where: { id: payload.id } });
				}
				break;

			case "upsertMeroShareAccount": {
				const { created_at, updated_at, ...msPayload } = payload;
				const cleanMsData = {
					accountName: msPayload.accountName || "My MeroShare",
					dpId: Number(msPayload.dpId) || 174,
					dpName: msPayload.dpName || null,
					username: msPayload.username || "",
					password: msPayload.password || "",
					crn: msPayload.crn || null,
					pin: msPayload.pin || null,
					demat: msPayload.demat || null,
					clientCode: msPayload.clientCode || null,
					cachedPortfolio: msPayload.cachedPortfolio || null,
					totalValue:
						msPayload.totalValue ? Number(msPayload.totalValue) : null,
					lastSyncedAt:
						msPayload.lastSyncedAt ? new Date(msPayload.lastSyncedAt) : null,
					userId,
				};

				await prisma.meroShareAccount.upsert({
					where: { id: msPayload.id || "new" },
					create: {
						id: msPayload.id || "ms-" + Date.now(),
						...cleanMsData,
					},
					update: cleanMsData,
				});
				break;
			}

			case "deleteMeroShareAccount":
				await prisma.meroShareAccount.delete({ where: { id: payload.id } });
				break;

			case "confirmRecurring":
				await confirmRecurringTransaction(
					userId,
					payload.transactionId,
					payload.notificationId
				);
				break;

			case "declineRecurring":
				await declineRecurringTransaction(
					userId,
					payload.transactionId,
					payload.notificationId
				);
				break;

			case "markNotificationRead":
				await markNotificationAsRead(userId, payload.id);
				break;

			case "markAllNotificationsRead":
				await markAllNotificationsAsRead(userId);
				break;

			case "deleteNotification":
				await deleteNotificationById(userId, payload.id);
				break;

			default:
				return NextResponse.json({ error: "Unknown action" }, { status: 400 });
		}

		return NextResponse.json({ success: true });
	} catch (err: any) {
		return NextResponse.json({ error: err.message }, { status: 500 });
	}
}
