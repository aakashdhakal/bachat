/**
 * Shared transaction sync/dedup helpers used by both server routes and client
 * components. Must stay dependency-free and deterministic across runtimes so a
 * derived statement transaction ID computed on the server matches the one
 * computed on the client for the same statement row.
 */

export type BillType = "nea" | "worldlink" | "water" | "telecom";

const WHITESPACE_RE = /\s+/g;

/** Trim, collapse internal whitespace and lowercase a title/particular. */
export function normalizeTitle(raw?: string | null): string {
	if (!raw || typeof raw !== "string") return "";
	return raw.trim().replace(WHITESPACE_RE, " ").toLowerCase();
}

/** Normalize an amount to a stable comparable string ("1234.50"). */
export function normalizeAmount(amount?: number | null): string {
	const n = Number(amount);
	if (!Number.isFinite(n)) return "0.00";
	return n.toFixed(2);
}

/**
 * Deterministic FNV-1a hash (32bit, two rounds with different offsets) over a
 * string. Returns 16 hex chars. Pure JS so client & server agree.
 */
export function fnv1a64Hex(input: string): string {
	let h1 = 0x811c9dc5;
	let h2 = 0x019d5c15;
	for (let i = 0; i < input.length; i++) {
		const ch = input.charCodeAt(i);
		h1 ^= ch;
		h1 = Math.imul(h1, 0x01000193) >>> 0;
		h2 ^= ch + i;
		h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
	}
	return (
		h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")
	);
}

interface DeriveStatementTxnIdInput {
	accountId?: string | null;
	date?: string | null;
	amount?: number | string | null;
	type?: string | null;
	particular?: string | null;
}

/**
 * Derive a stable pseudo merchant_txn_id for statement rows that carry no
 * provider reference (e.g. imported statement rows which only have
 * tranDate / tranAmt / tranPartTranType / tranParticular).
 *
 * Same statement row always yields the same id on every sync, so repeated
 * syncs converge via the Transaction.merchant_txn_id unique index instead of
 * inserting duplicates.
 */
export function deriveStatementTxnId(input: DeriveStatementTxnIdInput): string {
	const basis = [
		input.accountId || "",
		(input.date || "").toString().slice(0, 10),
		normalizeAmount(
			typeof input.amount === "string" ? parseFloat(input.amount) : input.amount,
		),
		(input.type || "").toLowerCase(),
		normalizeTitle(input.particular),
	].join("|");
	return `syn-${fnv1a64Hex(basis)}`;
}

const BILL_TYPE_PATTERNS: Array<[BillType, RegExp]> = [
	["nea", /\b(nea|electricity|bijuli|vidyut)\b/i],
	["worldlink", /\b(worldlink|wlink|internet|vianet|subisu|fiber|classictech)\b/i],
	["water", /\b(khanepani|water)\b/i],
	["telecom", /\b(ntc|namaste|ncell|topup|recharge)\b/i],
];

/** Classify free text into a bill/utility category, or null if generic. */
export function classifyBillType(text?: string | null): BillType | null {
	if (!text) return null;
	for (const [type, re] of BILL_TYPE_PATTERNS) {
		if (re.test(text)) return type;
	}
	return null;
}

const TRANSFER_PATTERNS = /\b(wallet\s*load|money\s*transferred|fund\s*transferred|fund\s*transfer|bank\s*transfer|transfer\s*to|transferred\s*from|send\s*money|send\s*fund|cips\/|ips\/|nicenpka\s*fund|cips\s*fund|interbank\s*transfer|internal\s*transfer)\b/i;

/** True when narration or vendor represents an inter-account or wallet transfer */
export function isTransferTransaction(text?: string | null): boolean {
	if (!text) return false;
	return TRANSFER_PATTERNS.test(text);
}

/**
 * True when two titles plausibly refer to the same vendor/service:
 * normalized equality, or containment of one in the other (min length guard
 * to avoid trivial matches like "test" inside everything).
 */
export function titlesRelated(aTitle?: string | null, bTitle?: string | null): boolean {
	const a = normalizeTitle(aTitle);
	const b = normalizeTitle(bTitle);
	if (!a || !b) return false;
	if (a === b) return true;
	if (a.length < 4 || b.length < 4) return false;
	return a.includes(b) || b.includes(a);
}

/**
 * True when two dates fall within `maxDays` of each other. Accepts any
 * parseable date strings (Transaction.date is stored as YYYY-MM-DD string).
 * Unparseable inputs never match (returns false).
 */
export function withinDays(aDate?: string | null, bDate?: string | null, maxDays = 45): boolean {
	if (!aDate || !bDate) return false;
	const a = new Date(aDate).getTime();
	const b = new Date(bDate).getTime();
	if (isNaN(a) || isNaN(b)) return false;
	return Math.abs(a - b) / 86400000 <= maxDays;
}

export interface LinkedConflictCheck {
	isConflict: boolean;
	feeDifference?: number;
	billType?: BillType | null;
	reason?: string;
}

/**
 * Detects if two transactions represent the same bill payment made via a linked bank account
 * (e.g. wallet bill payment for 1,983 vs bank statement for 1,988.65 including Rs 5.65 gateway fee).
 */
export function detectLinkedBillConflict(
	txA: { id?: string; title?: string | null; amount: number; date: string; bill_id?: string | null; vendor_name?: string | null; note?: string | null },
	txB: { id?: string; title?: string | null; amount: number; date: string; bill_id?: string | null; vendor_name?: string | null; note?: string | null }
): LinkedConflictCheck {
	if (!txA || !txB || (txA.id && txB.id && txA.id === txB.id)) {
		return { isConflict: false };
	}

	// Skip if either transaction is marked declined (e.g. merged/suppressed duplicate)
	if ((txA as any).status === "declined" || (txB as any).status === "declined") {
		return { isConflict: false };
	}

	// Check if already reconciled with each other or marked conflict_resolved / conflict_dismissed
	const noteA = (txA.note || "").toLowerCase();
	const noteB = (txB.note || "").toLowerCase();
	const idA = (txA.id || "").toLowerCase();
	const idB = (txB.id || "").toLowerCase();
	const refA = (((txA as any).merchant_txn_id as string) || "").toLowerCase();
	const refB = (((txB as any).merchant_txn_id as string) || "").toLowerCase();

	const isResolvedA =
		noteA.includes("[conflict_resolved]") ||
		noteA.includes("[conflict_dismissed]") ||
		(idB && (noteA.includes(`reconciled_with:${idB}`) || noteA.includes(`conflict_dismissed:${idB}`))) ||
		(refB && refB !== "-" && noteA.includes(`reconciled_ref:${refB}`));

	const isResolvedB =
		noteB.includes("[conflict_resolved]") ||
		noteB.includes("[conflict_dismissed]") ||
		(idA && (noteB.includes(`reconciled_with:${idA}`) || noteB.includes(`conflict_dismissed:${idA}`))) ||
		(refA && refA !== "-" && noteB.includes(`reconciled_ref:${refA}`));

	if (isResolvedA || isResolvedB) {
		return { isConflict: false };
	}

	// Must be within 5 days of each other
	if (!withinDays(txA.date, txB.date, 5)) {
		return { isConflict: false };
	}

	const billTypeA = classifyBillType(`${txA.title || ""} ${txA.vendor_name || ""} ${txA.note || ""}`);
	const billTypeB = classifyBillType(`${txB.title || ""} ${txB.vendor_name || ""} ${txB.note || ""}`);

	const sameBill =
		Boolean(txA.bill_id && txB.bill_id && txA.bill_id === txB.bill_id) ||
		(billTypeA !== null && billTypeA === billTypeB) ||
		titlesRelated(txA.title, txB.title);

	if (!sameBill) {
		return { isConflict: false };
	}

	const diff = Math.abs(txA.amount - txB.amount);
	// Amount is identical or differs by a realistic convenience/gateway fee (e.g. Rs. 0 to 15)
	if (diff <= 15) {
		return {
			isConflict: true,
			feeDifference: Math.round(diff * 100) / 100,
			billType: billTypeA || billTypeB,
			reason: diff > 0.05
				? `Potential duplicate bill payment with Rs. ${diff.toFixed(2)} linked account convenience fee`
				: `Exact duplicate bill payment recorded on two separate accounts`
		};
	}

	return { isConflict: false };
}
