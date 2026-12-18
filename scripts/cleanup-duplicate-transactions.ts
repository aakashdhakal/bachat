/**
 * One-off maintenance script:
 * 1. Merges duplicate ledger rows created by repeated wallet/bank syncs
 *    (same account, date, amount, type and normalized title -> one row).
 * 2. Backfills deterministic merchant_txn_id for statement-sourced rows
 *    that have none, so future syncs dedupe against them.
 *
 * Run: DATABASE_URL=... npx tsx scripts/cleanup-duplicate-transactions.ts [--dry-run]
 */
import { createPrismaClient } from "../lib/prisma-client-factory";
import { deriveStatementTxnId, normalizeTitle } from "../lib/txn-sync";

const dryRun = process.argv.includes("--dry-run");

const prisma = createPrismaClient();

async function main() {
	const accounts = await prisma.financialAccount.findMany();
	const accountById = new Map(accounts.map((a) => [a.id, a]));

	const txns = await prisma.transaction.findMany({
		orderBy: [{ date: "asc" }, { created_at: "asc" }],
	});

	// ---- 1. Merge duplicate groups --------------------------------------
	interface Group {
		key: string;
		rows: typeof txns;
	}
	const groups = new Map<string, Group>();
	for (const t of txns) {
		const acc = t.accountId || "-";
		const key = [
			t.userId,
			acc,
			t.type,
			(t.date || "").slice(0, 10),
			Number(t.amount).toFixed(2),
			normalizeTitle(t.title),
		].join("|");
		const g = groups.get(key) || { key, rows: [] };
		g.rows.push(t);
		groups.set(key, g);
	}

	let deleted = 0;
	let linkedRefs = 0;
	for (const g of groups.values()) {
		if (g.rows.length < 2) continue;

		// Keeper priority: paid status, bill linkage, existing merchant ref,
		// then oldest record.
		const score = (t: (typeof g.rows)[number]) =>
			(t.status === "paid" ? 8 : 0) +
			(t.bill_id ? 4 : 0) +
			(t.merchant_txn_id && t.merchant_txn_id !== "-" ? 2 : 0) +
			(t.note ? 1 : 0);
		const sorted = [...g.rows].sort(
			(a, b) =>
				score(b) - score(a) ||
				new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
		);
		const keeper = sorted[0];
		const drop = sorted.slice(1);

		// Carry over any reference the duplicates had but the keeper lacks.
		const carriedRef =
			keeper.merchant_txn_id ||
			drop.find((d) => d.merchant_txn_id && d.merchant_txn_id !== "-")
				?.merchant_txn_id;
		const carriedBill = keeper.bill_id || drop.find((d) => d.bill_id)?.bill_id;

		console.log(
			`DUPLICATE GROUP (${g.rows.length}x): ${keeper.date} Rs.${keeper.amount} "${keeper.title}" acct=${keeper.accountId}`,
		);

		if (!dryRun) {
			if (
				((carriedRef && carriedRef !== keeper.merchant_txn_id) ||
					(carriedBill && carriedBill !== keeper.bill_id))
			) {
				await prisma.transaction.update({
					where: { id: keeper.id },
					data: {
						...(carriedRef && carriedRef !== keeper.merchant_txn_id
							? { merchant_txn_id: carriedRef }
							: {}),
						...(carriedBill && carriedBill !== keeper.bill_id
							? { bill_id: carriedBill }
							: {}),
					},
				});
				linkedRefs++;
			}
			for (const d of drop) {
				await prisma.transaction.delete({ where: { id: d.id } });
				deleted++;
			}
		}
	}

	// ---- 2. Backfill derived refs for bank rows -------------------
	let backfilled = 0;
	// Re-fetch: the merge step above may have removed rows from the DB.
	const survivors = await prisma.transaction.findMany({
		orderBy: [{ date: "asc" }, { created_at: "asc" }],
	});
	for (const t of survivors) {
		if (t.merchant_txn_id && t.merchant_txn_id !== "-") continue;
		// Bill-linked payments carry user-facing titles that never equal raw
		// statement particulars, so a derived ref would never collide with
		// future statements anyway - reconciliation covers those instead.
		if (t.bill_id) continue;
		const acc = t.accountId ? accountById.get(t.accountId) : undefined;
		if (!acc || acc.type !== "bank") continue;

		const derived = deriveStatementTxnId({
			accountId: t.accountId,
			date: t.date,
			amount: Number(t.amount),
			type: t.type === "income" ? "income" : "expense",
			particular: t.title,
		});

		const clash = await prisma.transaction.findUnique({
			where: { merchant_txn_id: derived },
		});
		if (clash && clash.id !== t.id) {
			console.log(
				`SKIP backfill (ref exists): ${t.date} Rs.${t.amount} "${t.title}" -> ${derived}`,
			);
			continue;
		}
		console.log(
			`BACKFILL ${t.date} Rs.${t.amount} "${t.title}" -> ${derived}`,
		);
		if (!dryRun) {
			await prisma.transaction.update({
				where: { id: t.id },
				data: { merchant_txn_id: derived },
			});
		}
		backfilled++;
	}

	console.log(
		`\nSummary: ${deleted} duplicate row(s) deleted, ${linkedRefs} keeper(s) updated with carried refs, ${backfilled} ref(s) backfilled.${dryRun ? " (dry-run, nothing written)" : ""}`,
	);
}

main()
	.catch((e) => {
		console.error(e);
		process.exitCode = 1;
	})
	.finally(() => prisma.$disconnect());
