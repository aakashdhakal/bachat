import { prisma } from "@/lib/prisma";
import { isTransferTransaction } from "@/lib/txn-sync";

/**
 * Server-only module that owns the "persist a provider statement" pipeline
 * shared across statement import and transaction sync flows.
 *
 * Pipeline per statement row:
 *   1. Skip if `merchant_txn_id` already stored (exact dedupe via unique index)
 *   2. Classify an expense/income category from the title keywords
 *   3. Cross-reference the user's bills to link the payment to a Bill
 *   4. Reconcile with an existing ledger entry of same amount/date so bill
 *      payments recorded manually are linked (not duplicated)
 *   5. Create the transaction as `pending` otherwise
 */

export interface StatementTx {
	/** Provider reference used as merchant_txn_id (real id or derived). */
	ref: string;
	title: string;
	/** Optional provider service name included in classification. */
	service?: string;
	amount: number;
	type: "income" | "expense";
	/** YYYY-MM-DD */
	date: string;
	note?: string;
	vendorName?: string;
}

interface PersistStatementParams {
	userId: string;
	accountId: string;
	/** Vendor stored on created transactions, e.g. "Bank". */
	vendorName: string;
	/** Human label used in notes, e.g. "Bank statement". */
	sourceLabel: string;
	txs: StatementTx[];
}

const BILL_TYPE_FLAGS = {
	isNea: /\b(nea|electricity|bijuli|vidyut)\b/i,
	isWorldlink: /\b(worldlink|wlink|internet|vianet|subisu|fiber)\b/i,
	isWater: /\b(khanepani|water)\b/i,
} as const;

/**
 * Persist normalized statement rows for one account.
 *
 * Mirrors the historical per-route behavior exactly (category cascade,
 * 45-day reconciliation window) so swapping routes over is a no-op
 * functionally.
 */
export async function persistStatementTransactions({
	userId,
	accountId,
	vendorName,
	sourceLabel,
	txs,
}: PersistStatementParams): Promise<void> {
	if (!Array.isArray(txs) || txs.length === 0) return;

	const userCategories = await prisma.category.findMany();
	const userBills = await prisma.bill.findMany({ where: { userId } });

	const generalExpenseCat =
		userCategories.find((c) => c.type === "expense")?.id || "cat-1";
	const generalIncomeCat =
		userCategories.find((c) => c.type === "income")?.id || "cat-income";

	for (const tx of txs) {
		if (!tx.ref) continue;

		// Layer 1 - exact dedupe against the unique merchant_txn_id index.
		const existing = await prisma.transaction.findUnique({
			where: { merchant_txn_id: tx.ref },
		});
		if (existing) continue;

		// Layer 1.5 - check if this statement row's reference was already merged / reconciled
		// into an existing transaction (e.g. conflict resolved by keeping bank or wallet payment).
		const alreadyReconciled = await prisma.transaction.findFirst({
			where: {
				userId,
				note: { contains: `[reconciled_ref:${tx.ref}]` },
			},
		});
		if (alreadyReconciled) continue;

		const titleLower = `${tx.title} ${tx.service || ""}`.toLowerCase();

		const matchedCatId = matchCategory(
			titleLower,
			tx.type === "income" ? generalIncomeCat : generalExpenseCat,
			userCategories,
		);

		const flags = {
			isNea: BILL_TYPE_FLAGS.isNea.test(titleLower),
			isWorldlink: BILL_TYPE_FLAGS.isWorldlink.test(titleLower),
			isWater: BILL_TYPE_FLAGS.isWater.test(titleLower),
		};

		const matchedBill = findMatchingBill(userBills, titleLower, flags);
		const isBillTx = Boolean(matchedBill || flags.isNea || flags.isWorldlink || flags.isWater);
		const isTransfer = isTransferTransaction(titleLower);

		// Layer 2 - reconcile with an existing ledger entry:
		// A. Same account and exact amount (standard statement reconciliation)
		// B. Cross-account bill payment where user paid via wallet linked to bank (e.g. Wallet 1,983 vs Bank 1,988.65 with Rs 5.65 fee)
		const candidateTransactions = await prisma.transaction.findMany({
			where: {
				userId,
				...(isBillTx ? {} : { accountId }),
				amount: isBillTx
					? { gte: Math.max(0, tx.amount - 15), lte: tx.amount + 15 }
					: { gte: tx.amount - 0.01, lte: tx.amount + 0.01 },
			},
		});

		const txDateObj = new Date(tx.date);
		const matchedCand = candidateTransactions.find((cand) => {
			const candTitleLower =
				`${cand.title} ${cand.note || ""} ${cand.vendor_name || ""}`.toLowerCase();
			const candIsNea = BILL_TYPE_FLAGS.isNea.test(candTitleLower);
			const candIsWl = BILL_TYPE_FLAGS.isWorldlink.test(candTitleLower);
			const candIsWater = BILL_TYPE_FLAGS.isWater.test(candTitleLower);

			const candDateObj = new Date(cand.date);
			const diffDays =
				!isNaN(candDateObj.getTime()) && !isNaN(txDateObj.getTime())
					? Math.abs(candDateObj.getTime() - txDateObj.getTime()) /
						(1000 * 60 * 60 * 24)
					: 0;

			// Cross-account linked bill matching (e.g. Wallet bill vs Bank direct debit)
			if (isBillTx && cand.accountId !== accountId) {
				const isMatchingBillType =
					(flags.isNea && candIsNea) ||
					(flags.isWorldlink && candIsWl) ||
					(flags.isWater && candIsWater) ||
					(matchedBill && cand.bill_id === matchedBill.id);

				if (isMatchingBillType && diffDays <= 7) {
					return true;
				}
				return false;
			}

			// Same account matching
			const isSameType =
				(flags.isNea && candIsNea) ||
				(flags.isWorldlink && candIsWl) ||
				(flags.isWater && candIsWater) ||
				(matchedBill && cand.bill_id === matchedBill.id) ||
				cand.categoryId === matchedCatId ||
				candTitleLower.includes(tx.title.toLowerCase()) ||
				titleLower.includes(cand.title.toLowerCase());

			if (!isSameType) return false;
			return diffDays <= 45; // Match within a monthly billing cycle window
		});

		if (matchedCand) {
			const feeDiff = Math.abs(tx.amount - matchedCand.amount);
			const isLinkedCrossAccount = matchedCand.accountId !== accountId;
			const candNote = matchedCand.note || "";
			const candNoteLower = candNote.toLowerCase();
			const candIsAlreadyReconciled =
				candNoteLower.includes("reconciled with") ||
				candNoteLower.includes("[conflict_resolved]") ||
				candNoteLower.includes("[conflict_dismissed]") ||
				candNoteLower.includes("[reconciled_ref:");

			if (isLinkedCrossAccount && feeDiff > 0.01) {
				// If the candidate transaction was already reconciled in previous conflict resolution,
				// do NOT create a new duplicate. Simply link the ref into note and skip.
				if (candIsAlreadyReconciled) {
					if (!candNoteLower.includes(`[reconciled_ref:${tx.ref.toLowerCase()}]`)) {
						await prisma.transaction.update({
							where: { id: matchedCand.id },
							data: {
								note: `${candNote} [reconciled_ref:${tx.ref}]`,
							},
						});
					}
					continue;
				}

				// Record on statement with note explaining the linked gateway fee
				await prisma.transaction.create({
					data: {
						userId,
						accountId,
						categoryId: matchedCatId,
						type: tx.type,
						amount: tx.amount,
						title: tx.title,
						vendor_name: vendorName,
						status: "paid",
						date: tx.date,
						note: `Linked bank payment for ${matchedCand.title} via ${vendorName} (Includes Rs. ${feeDiff.toFixed(2)} gateway fee, Ref: ${tx.ref})`,
						merchant_txn_id: tx.ref,
						bill_id: matchedBill?.id || matchedCand.bill_id,
					},
				});
				continue;
			}

			if (candIsAlreadyReconciled) {
				if (!candNoteLower.includes(`[reconciled_ref:${tx.ref.toLowerCase()}]`)) {
					await prisma.transaction.update({
						where: { id: matchedCand.id },
						data: {
							note: `${candNote} [reconciled_ref:${tx.ref}]`,
						},
					});
				}
				continue;
			}

			await prisma.transaction.update({
				where: { id: matchedCand.id },
				data: {
					merchant_txn_id: tx.ref,
					bill_id: matchedBill?.id || matchedCand.bill_id,
				},
			});
			continue;
		}

		// A statement row proves the bill is being paid - reflect it on the bill.
		const now = new Date();
		if (matchedBill && matchedBill.status !== "paid") {
			await prisma.bill
				.update({
					where: { id: matchedBill.id },
					data: { status: "pending", lastSyncedAt: now },
				})
				.catch(() => {});
		}

		const isIncome = tx.type === "income";
		await prisma.transaction.create({
			data: {
				userId,
				accountId,
				categoryId: isIncome
					? matchedCatId
					: (isTransfer
						? (userCategories.find((c) => c.name.toLowerCase() === "transfer" || c.id === "cat-19")?.id || matchedCatId)
						: matchedCatId),
				type: isIncome ? "income" : (isTransfer ? "transfer" : tx.type),
				amount: tx.amount,
				title: tx.title,
				vendor_name: tx.vendorName || vendorName,
				status: "pending",
				date: tx.date,
				note: tx.note ? tx.note : `Auto-synced from ${sourceLabel} (Ref: ${tx.ref})`,
				merchant_txn_id: tx.ref,
				bill_id: matchedBill?.id,
			},
		});
	}
}

function matchCategory(
	titleLower: string,
	fallbackCatId: string,
	userCategories: Array<{ id: string; name: string; type?: string }>,
): string {
	let matchedCatId = fallbackCatId;
	const isIncome = userCategories.find((c) => c.id === fallbackCatId)?.type === "income";

	if (isTransferTransaction(titleLower)) {
		if (isIncome) {
			const c = userCategories.find(
				(c) =>
					c.id === "cat-20" ||
					(c.type === "income" && (c.name.toLowerCase() === "transfer" || c.name.toLowerCase().includes("transfer"))),
			);
			if (c) return c.id;
			return "cat-20";
		}
		const c = userCategories.find(
			(c) =>
				c.id === "cat-19" ||
				(c.type === "expense" && (c.name.toLowerCase() === "transfer" || c.name.toLowerCase().includes("transfer"))),
		);
		if (c) return c.id;
		return "cat-19";
	}

	if (/\b(nea|electricity|bijuli)\b/i.test(titleLower)) {
		const c = userCategories.find(
			(c) =>
				c.name.toLowerCase().includes("electric") ||
				c.name.toLowerCase().includes("util") ||
				c.name.toLowerCase() === "bills",
		);
		if (c) matchedCatId = c.id;
	} else if (/\b(worldlink|internet|vianet|subisu|fiber)\b/i.test(titleLower)) {
		const c = userCategories.find(
			(c) =>
				c.name.toLowerCase().includes("internet") ||
				c.name.toLowerCase().includes("util") ||
				c.name.toLowerCase() === "bills",
		);
		if (c) matchedCatId = c.id;
	} else if (/\b(khanepani|water)\b/i.test(titleLower)) {
		const c = userCategories.find(
			(c) =>
				c.name.toLowerCase().includes("water") ||
				c.name.toLowerCase().includes("util") ||
				c.name.toLowerCase() === "bills",
		);
		if (c) matchedCatId = c.id;
	} else if (/\b(ntc|namaste|ncell|topup|recharge)\b/i.test(titleLower)) {
		const c = userCategories.find(
			(c) =>
				c.name.toLowerCase().includes("phone") ||
				c.name.toLowerCase().includes("telecom") ||
				c.name.toLowerCase().includes("util") ||
				c.name.toLowerCase() === "bills",
		);
		if (c) matchedCatId = c.id;
	}

	return matchedCatId;
}

function findMatchingBill(
	userBills: Array<{ id: string; name: string; type: string; status?: string }>,
	titleLower: string,
	flags: { isNea: boolean; isWorldlink: boolean; isWater: boolean },
) {
	return userBills.find((b) => {
		if (
			flags.isNea &&
			(b.type === "nea" || /\b(nea|electricity|bijuli|vidyut)\b/i.test(b.name))
		)
			return true;
		if (
			flags.isWorldlink &&
			(b.type === "worldlink" ||
				/\b(worldlink|internet|vianet|subisu|fiber)\b/i.test(b.name))
		)
			return true;
		if (
			flags.isWater &&
			(b.type === "water" || /\b(khanepani|water)\b/i.test(b.name))
		)
			return true;
		return b.name && titleLower.includes(b.name.toLowerCase());
	});
}
