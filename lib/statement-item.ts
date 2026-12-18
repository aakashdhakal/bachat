import { deriveStatementTxnId } from "@/lib/txn-sync";

/**
 * Client-side normalizer for raw statement rows returned by the provider
 * statement import sources. Each source
 * shapes its items differently; this maps any of them onto one canonical
 * shape used by the ledger reconciliation in AccountsGrid.
 */
export interface NormalizedStatementItem {
	type: "income" | "expense";
	amount: number;
	/** YYYY-MM-DD */
	date: string;
	/** Raw description before formatting. */
	particular: string;
	/** Stable provider reference (real id or derived) used as merchant_txn_id. */
	ref: string;
	remarks?: string;
	vendorName?: string;
}

export function normalizeStatementItem(
	item: any,
	accountId: string,
): NormalizedStatementItem {
	const isDebitField =
		item.is_debit === true ||
		item.debit === true ||
		String(item.is_debit).toLowerCase() === "true" ||
		String(item.debit).toLowerCase() === "true";

	const isCreditField =
		item.is_debit === false ||
		item.debit === false ||
		String(item.is_debit).toLowerCase() === "false" ||
		String(item.debit).toLowerCase() === "false";

	let isCredit = false;
	if (isCreditField && !isDebitField) {
		isCredit = true;
	} else if (isDebitField) {
		isCredit = false;
	} else {
		isCredit =
			item.type === "income" ||
			item.type?.toLowerCase?.() === "credit" ||
			item.balance?.type === "credit" ||
			item.type?.name === "Cashback" ||
			item.type?.name === "Link payment" ||
			item.direction === "INWARD" ||
			item.tranPartTranType === "CR";
	}
	const type: "income" | "expense" = isCredit ? "income" : "expense";
	const amount = Math.abs(Number(item.tranAmt ?? item.amount ?? 0));

	let date = new Date().toISOString().split("T")[0];
	if (item.created_on) {
		date =
			item.created_on.includes("T") ?
				item.created_on.split("T")[0]
			:	item.created_on;
	} else if (item.transaction_date) {
		try {
			const parsed = Number(item.transaction_date);
			if (!isNaN(parsed) && parsed > 0) {
				date = new Date(parsed).toISOString().split("T")[0];
			}
		} catch (e) {}
	} else if (item.tranDate) {
		date =
			item.tranDate.includes("T") ?
				item.tranDate.split("T")[0]
			:	item.tranDate;
	}

	const particular = (
		item.title ||
		item.narration ||
		item.service_name ||
		item.product_code ||
		item.tranParticular ||
		item.particulars ||
		item.particular ||
		item.description ||
		"Wallet Transaction"
	).trim();

	// Prefer the server-normalized reference (real provider id or derived
	// stable id for ID-less bank mini-statement rows) so the merchant_txn_id
	// unique index can dedupe repeated syncs.
	const ref =
		item.transaction_code ? String(item.transaction_code)
		: item.idx ? String(item.idx)
		: item.id ? String(item.id)
		: item.chqNo ? String(item.chqNo)
		: item.instructionId ? String(item.instructionId)
		: deriveStatementTxnId({
				accountId,
				date,
				amount,
				type,
				particular,
			});

	const remarks = (
		item.remarks ||
		item.properties?.remarks ||
		item.properties?.description ||
		item.properties?.purpose_of_payment ||
		item.properties?.purpose ||
		item.narration ||
		""
	).trim();

	const vendorName = (
		item.vendor_name ||
		item.properties?.merchantName ||
		item.properties?.receiverName ||
		(isCredit ? item.properties?.["Initiator Name"] || item.properties?.initiator : undefined) ||
		item.service ||
		item.service_name ||
		item.product_name ||
		undefined
	)?.trim();

	return { type, amount, date, particular, ref, remarks: remarks || undefined, vendorName };
}
