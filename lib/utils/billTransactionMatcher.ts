import { Bill, Transaction } from "@/lib/types/budget";

export interface BillMatchCriteria {
	merchantTxnId?: string;
	billNumber?: string;
	invoiceNo?: string;
	amount?: number;
	date?: string; // YYYY-MM-DD
	paidDate?: string;
	billDate?: string;
	periodOrMonth?: string;
	consumerId?: string;
	scNo?: string;
	username?: string;
	provider?: string;
	billName?: string;
}

/**
 * Checks if two dates are within a specified threshold of days
 */
export function isNearDate(d1?: string, d2?: string, thresholdDays = 15): boolean {
	if (!d1 || !d2) return false;
	try {
		const t1 = new Date(d1.slice(0, 10)).getTime();
		const t2 = new Date(d2.slice(0, 10)).getTime();
		if (isNaN(t1) || isNaN(t2)) return false;
		return Math.abs(t1 - t2) <= thresholdDays * 86400000;
	} catch {
		return false;
	}
}

/**
 * Smart Bill Transaction Matcher
 * Eliminates duplicate entries and accurately finds synced or manual transactions from
 * imported statements or manual entries for the specific billing cycle.
 */
export function findMatchingBillTransaction(
	transactions: Transaction[],
	bill: Bill,
	criteria?: BillMatchCriteria,
): Transaction | undefined {
	if (!transactions || transactions.length === 0) return undefined;

	const billNameLower = (bill.name || "").toLowerCase().trim();
	const billProviderLower = (bill.provider || "").toLowerCase().trim();
	const creds = (bill.credentials as any) || {};

	const consumerId = (criteria?.consumerId || creds.consumer_id || "").toLowerCase().trim();
	const scNo = (criteria?.scNo || creds.sc_no || "").toLowerCase().trim();
	const username = (criteria?.username || creds.username || "").toLowerCase().trim();
	const merchantTxnId = (criteria?.merchantTxnId || "").trim();
	const billNumber = (criteria?.billNumber || "").trim();
	const invoiceNo = (criteria?.invoiceNo || "").trim();

	const targetAmount = criteria?.amount !== undefined && criteria?.amount !== null ? Number(criteria.amount) : bill.amount;
	const targetDate = criteria?.paidDate || criteria?.date || criteria?.billDate;
	const periodOrMonth = (criteria?.periodOrMonth || "").toLowerCase().trim();

	// 1. First priority: Exact Merchant / Invoice / Reference / Bill Number ID Match
	if (merchantTxnId && merchantTxnId !== "-") {
		const txnIdMatch = transactions.find((t: any) => {
			const ref = String(t.reference_id || "");
			const desc = String(t.description || "");
			const note = String(t.note || "");
			const title = String(t.title || "");
			return (
				t.merchant_txn_id === merchantTxnId ||
				ref === merchantTxnId ||
				desc.includes(merchantTxnId) ||
				note.includes(merchantTxnId) ||
				title.includes(merchantTxnId)
			);
		});
		if (txnIdMatch) return txnIdMatch;
	}

	if (billNumber && billNumber !== "-") {
		const billNumMatch = transactions.find((t: any) => {
			const ref = String(t.reference_id || "");
			const title = String(t.title || "");
			const note = String(t.note || "");
			return (
				t.merchant_txn_id === billNumber ||
				ref === billNumber ||
				title.includes(billNumber) ||
				note.includes(billNumber)
			);
		});
		if (billNumMatch) return billNumMatch;
	}

	if (invoiceNo && invoiceNo !== "-") {
		const invMatch = transactions.find((t: any) => {
			const ref = String(t.reference_id || "");
			const title = String(t.title || "");
			const note = String(t.note || "");
			return (
				t.merchant_txn_id === invoiceNo ||
				ref === invoiceNo ||
				title.includes(invoiceNo) ||
				note.includes(invoiceNo)
			);
		});
		if (invMatch) return invMatch;
	}

	// 2. Second priority: Specific Bill ID match with cycle/date/amount relevance
	const directBillMatches = transactions.filter((t) => t.bill_id && t.bill_id === bill.id);
	if (directBillMatches.length > 0) {
		// Try to find the one matching this specific period, date, or amount
		const matchedByPeriod = directBillMatches.find((t) => {
			if (periodOrMonth && (t.title.toLowerCase().includes(periodOrMonth) || (t.note && t.note.toLowerCase().includes(periodOrMonth)))) {
				return true;
			}
			if (targetDate && isNearDate(t.date, targetDate, 15)) {
				return true;
			}
			if (targetAmount && targetAmount > 0 && Math.abs(t.amount - targetAmount) <= 2) {
				if (!targetDate || isNearDate(t.date, targetDate, 30)) return true;
			}
			return false;
		});
		if (matchedByPeriod) return matchedByPeriod;

		// If no date/period criteria specified, return the most recent transaction linked to this bill
		if (!targetDate && !periodOrMonth && !targetAmount) {
			return directBillMatches.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
		}
	}

	// 3. Third priority: Specific Identifier Match (Consumer ID / SC No / Username)
	if (consumerId || scNo || username) {
		const idMatches = transactions.filter((t: any) => {
			const text = `${t.title || ""} ${t.description || ""} ${t.note || ""} ${t.vendor_name || ""}`.toLowerCase();
			const hasId =
				(consumerId && text.includes(consumerId)) ||
				(scNo && text.includes(scNo)) ||
				(username && text.includes(username));

			if (!hasId) return false;

			if (targetAmount && targetAmount > 0) {
				const diff = Math.abs(t.amount - targetAmount);
				if (diff > 5.0 && diff / targetAmount > 0.05) return false;
			}

			if (targetDate && !isNearDate(t.date, targetDate, 20)) {
				return false;
			}

			return true;
		});

		if (idMatches.length > 0) {
			return idMatches.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
		}
	}

	// 4. Fourth priority: Synced Wallet & Bank Keywords + Amount & Date Matching
	// Matches imported statements and manual entries
	const fuzzyMatches = transactions.filter((t: any) => {
		const text = `${t.title || ""} ${t.description || ""} ${t.note || ""} ${t.vendor_name || ""} ${t.category_name || ""}`.toLowerCase();

		let isRelevant = false;
		if (bill.type === "nea") {
			isRelevant =
				text.includes("nea") ||
				text.includes("electricity") ||
				text.includes("bijuli") ||
				text.includes("nepal elec") ||
				text.includes("biddhyut") ||
				text.includes("vidyut") ||
				text.includes("light bill");
		} else if (bill.type === "worldlink") {
			isRelevant =
				text.includes("worldlink") ||
				text.includes("wlink") ||
				text.includes("world link") ||
				text.includes("internet bill") ||
				text.includes("fiber net");
		} else {
			isRelevant =
				(Boolean(billNameLower) && text.includes(billNameLower)) ||
				(Boolean(billProviderLower) && text.includes(billProviderLower));
		}

		if (!isRelevant) return false;

		// Check amount matching (exact or within Rs. 15 / 5% difference for linked account fee or rebate)
		if (targetAmount && targetAmount > 0) {
			const diff = Math.abs(t.amount - targetAmount);
			const isAmountClose = diff <= 15.0 || diff / targetAmount <= 0.05;
			if (!isAmountClose) return false;
		} else {
			// If no target amount specified, requires date or period match
			if (!targetDate && !periodOrMonth) return false;
		}

		// Check date proximity if targetDate is provided
		if (targetDate) {
			return isNearDate(t.date, targetDate, 15);
		}

		// Check period / month if provided
		if (periodOrMonth && text.includes(periodOrMonth)) {
			return true;
		}

		return false;
	});

	if (fuzzyMatches.length > 0) {
		return fuzzyMatches.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
	}

	return undefined;
}
