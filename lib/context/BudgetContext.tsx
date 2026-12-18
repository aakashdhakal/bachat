"use client";

import React, {
	createContext,
	useContext,
	useState,
	useEffect,
	useMemo,
	useRef,
	ReactNode,
} from "react";
import useSWR, { mutate as globalMutate } from "swr";
import {
	Account,
	Category,
	Transaction,
	Budget,
	SavingsGoal,
	FinancialSummary,
	CategoryExpenseSummary,
	MonthlyTrend,
	UserProfile,
	Bill,
	LoanRecord,
	MeroShareAccount,
	MeroShareHolding,
	AppNotification,
} from "../types/budget";
import {
	STATIC_CATEGORIES,
	STATIC_BUDGETS,
	STATIC_SAVINGS_GOALS,
} from "../constants";
import { useSession } from "next-auth/react";
import { safeSignOut } from "../auth-client";
import {
	adToBs,
	bsToAd,
	NEPALI_MONTHS_EN,
	ENGLISH_MONTHS,
	getMonthName,
	getMonthYearLabel,
	getPreviousMonthYear,
	getNextMonthYear,
} from "../utils/nepaliDate";

export const isSelfTransferCategory = (catId?: string, catName?: string): boolean => {
	const id = (catId || "").toLowerCase();
	const name = (catName || "").toLowerCase();
	if (
		id === "cat-self-transfer-expense" ||
		id === "cat-self-transfer-income" ||
		id.includes("self-transfer")
	) {
		return true;
	}
	if (name === "self transfer" || name.includes("self transfer")) {
		return true;
	}
	return false;
};

export const isSelfTransferTransaction = (
	tx: any,
	categoriesList?: Category[],
): boolean => {
	if (!tx) return false;
	if (tx.service_category === "Account Transfer") return true;
	const catId = (tx.category_id || tx.categoryId || "").toLowerCase();
	if (isSelfTransferCategory(catId)) return true;
	if (categoriesList && categoriesList.length > 0) {
		const found = categoriesList.find((c) => c.id === (tx.category_id || tx.categoryId));
		if (found && isSelfTransferCategory(found.id, found.name)) return true;
	}
	return false;
};

export const isIncomeTransaction = (
	tx: any,
	categoriesList?: Category[],
): boolean => {
	if (!tx) return false;
	if (isSelfTransferTransaction(tx, categoriesList)) return false;
	if (tx.type === "income") return true;
	if (tx.type === "transfer") {
		const catId = tx.category_id || tx.categoryId;
		if (catId === "cat-20") return true;
		const cat = categoriesList?.find((c) => c.id === catId);
		return cat?.type === "income";
	}
	return false;
};

export const isExpenseTransaction = (
	tx: any,
	categoriesList?: Category[],
): boolean => {
	if (!tx) return false;
	if (isSelfTransferTransaction(tx, categoriesList)) return false;
	if (tx.type === "expense" || !tx.type) return true;
	if (tx.type === "transfer") {
		const catId = tx.category_id || tx.categoryId;
		if (catId === "cat-20") return false;
		const cat = categoriesList?.find((c) => c.id === catId);
		if (cat?.type === "income") return false;
		return true;
	}
	return false;
};

interface BudgetContextType {
	accounts: Account[];
	categories: Category[];
	transactions: Transaction[];
	budgets: Budget[];
	savingsGoals: SavingsGoal[];

	currency: string;
	setCurrency: (curr: string) => void;
	dateSystem: "BS" | "AD";
	setDateSystem: (sys: "BS" | "AD") => void;

	// Period / Month Selection
	selectedYear: number;
	selectedMonth: number;
	selectedMonthLabel: string;
	isCurrentMonthSelected: boolean;
	availableYears: number[];
	availableMonths: {
		value: number;
		label: string;
		shortLabel: string;
		disabled?: boolean;
	}[];
	earliestRecordedPeriod: { year: number; month: number };
	canGoPreviousMonth: boolean;
	canGoNextMonth: boolean;
	setSelectedMonth: (month: number) => void;
	setSelectedYear: (year: number) => void;
	setSelectedPeriod: (year: number, month: number) => void;
	goToPreviousMonth: () => void;
	goToNextMonth: () => void;
	resetToCurrentMonth: () => void;
	isSupabaseConnected: boolean;
	isLoading: boolean;
	user: UserProfile | null;
	updateUserProfile: (updates: Partial<UserProfile>) => void;
	isAmountHidden: boolean;
	toggleAmountHidden: () => void;

	neaSettings: { location: string; sc_no: string; consumer_id: string } | null;
	updateNeaSettings: (
		settings: { location: string; sc_no: string; consumer_id: string } | null,
	) => void;

	worldlinkSettings: { username: string } | null;
	updateWorldlinkSettings: (
		settings: { username: string; password?: string } | null,
	) => void;

	bills: Bill[];
	addBill: (bill: any) => Promise<void>;
	updateBill: (id: string, updates: any) => Promise<void>;
	deleteBill: (id: string) => Promise<void>;
	neaDataList: any;
	loadingNea: boolean;
	neaError: string;
	fetchNeaData: (
		force?: boolean,
	) => Promise<{ success: boolean; error?: string; data?: any }>;

	worldlinkDataList: any;
	loadingWorldlink: boolean;
	worldlinkError: string;
	fetchWorldlinkData: (
		force?: boolean,
	) => Promise<{ success: boolean; error?: string; data?: any }>;

	meroShareAccounts: MeroShareAccount[];
	activeMeroShareAccountId: string | null;
	setActiveMeroShareAccountId: (id: string | null) => void;
	addMeroShareAccount: (
		account: Omit<MeroShareAccount, "id"> & { id?: string },
	) => Promise<MeroShareAccount>;
	updateMeroShareAccount: (
		id: string,
		updates: Partial<MeroShareAccount>,
	) => Promise<void>;
	deleteMeroShareAccount: (id: string) => Promise<void>;

	meroShareSettings: {
		clientId: number;
		username: string;
		password?: string;
	} | null;
	updateMeroShareSettings: (
		settings: { clientId: number; username: string; password?: string } | null,
	) => void;
	meroShareData: any;
	loadingMeroShare: boolean;
	meroShareError: string;
	fetchMeroShareData: (
		accountIdOrForce?: string | boolean,
		force?: boolean,
	) => Promise<{ success: boolean; error?: string; data?: any }>;

	summary: FinancialSummary;
	categoryExpenses: CategoryExpenseSummary[];
	monthlyTrends: MonthlyTrend[];

	// Actions
	addTransaction: (
		newTxData: Omit<Transaction, "id" | "created_at">,
		options?: { skipBalanceAdjustment?: boolean; dedupeFuzzy?: boolean },
	) => Promise<void>;
	updateTransaction: (
		id: string,
		tx: Partial<Transaction>,
		options?: { skipBalanceAdjustment?: boolean },
	) => Promise<void>;
	deleteTransaction: (id: string, revertBalance?: boolean) => Promise<void>;

	addAccount: (acc: Omit<Account, "id" | "created_at">) => Promise<void>;
	updateAccount: (id: string, acc: Partial<Account>) => Promise<void>;
	deleteAccount: (id: string) => Promise<void>;

	updateBudgetLimit: (categoryId: string, limit: number) => Promise<void>;
	upsertCategory: (cat: Category) => Promise<void>;
	deleteCategory: (id: string) => Promise<void>;
	addSavingsGoal: (goal: Omit<SavingsGoal, "id">) => Promise<void>;
	updateSavingsGoal: (id: string, amount: number) => Promise<void>;
	editSavingsGoal: (id: string, updates: Partial<SavingsGoal>) => Promise<void>;
	deleteSavingsGoal: (id: string) => Promise<void>;

	transferFunds: (
		fromAccountId: string,
		toAccountId: string,
		amount: number,
		note?: string,
	) => Promise<void>;
	resetToDemoData: () => void;
	refreshData: () => Promise<void>;

	// Auth methods
	signOutUser: () => Promise<void>;

	// Loans & Lending
	loans: LoanRecord[];
	addLoan: (
		loan: Omit<LoanRecord, "id" | "created_at">,
		options?: { recordTransaction?: boolean; updateAccountBalance?: boolean },
	) => Promise<void>;
	updateLoan: (id: string, updates: Partial<LoanRecord>) => Promise<void>;
	deleteLoan: (id: string, revertBalance?: boolean) => Promise<void>;
	settleLoan: (
		id: string,
		partialAmount?: number,
		accountId?: string,
		options?: { recordTransaction?: boolean; updateAccountBalance?: boolean },
	) => Promise<void>;

	// Notifications & Push
	notifications: AppNotification[];
	unreadNotificationsCount: number;
	confirmRecurring: (
		transactionId: string,
		notificationId?: string,
	) => Promise<void>;
	declineRecurring: (
		transactionId: string,
		notificationId?: string,
	) => Promise<void>;
	markNotificationRead: (id: string) => Promise<void>;
	markAllNotificationsRead: () => Promise<void>;
	deleteNotification: (id: string) => Promise<void>;
	clearAllNotifications: () => Promise<void>;
	checkNotifications: () => Promise<void>;
	pushSubscriptionActive: boolean;
	enableWebPushNotifications: () => Promise<boolean>;
	testPushNotification: () => Promise<boolean>;
}

const BudgetContext = createContext<BudgetContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = "bachat_financial_data_v2";

export const generateUniqueTxId = () =>
	"tx-" + Date.now() + "-" + Math.random().toString(36).substring(2, 9);

export const deduplicateTransactions = (list: Transaction[]): Transaction[] => {
	if (!Array.isArray(list)) return [];
	const seenIds = new Set<string>();
	const seenMerchantIds = new Set<string>();
	const result: Transaction[] = [];

	for (const tx of list) {
		if (!tx || !tx.id) continue;
		if (seenIds.has(tx.id)) continue;
		if (
			tx.merchant_txn_id &&
			tx.merchant_txn_id !== "-" &&
			seenMerchantIds.has(tx.merchant_txn_id)
		) {
			continue;
		}

		seenIds.add(tx.id);
		if (tx.merchant_txn_id && tx.merchant_txn_id !== "-") {
			seenMerchantIds.add(tx.merchant_txn_id);
		}
		result.push(tx);
	}
	return result;
};

export const crossReferenceWalletBill = (
	item: any,
	bills: Bill[],
	categories: Category[],
): {
	matchedBill?: Bill;
	categoryId: string;
	title: string;
	isBillPayment: boolean;
} => {
	const service = (
		item.service_name ||
		item.product_name ||
		item.productName ||
		item.product_code ||
		""
	).toLowerCase();
	const narration = (
		item.narration ||
		item.particular ||
		item.particulars ||
		item.title ||
		item.description ||
		item.tranParticular ||
		""
	).toLowerCase();
	const combined = `${service} ${narration}`;

	// 1. Check for NEA Electricity
	if (/\b(nea|electricity|vidyut|bijuli)\b/i.test(combined)) {
		const neaBill = bills.find(
			(b) =>
				b.type === "nea" ||
				b.name.toLowerCase().includes("electricity") ||
				b.name.toLowerCase().includes("nea"),
		);
		const catId = getBillCategoryId(categories, "nea");
		return {
			matchedBill: neaBill,
			categoryId: catId,
			title: neaBill ? `${neaBill.name} Payment` : "NEA Electricity Bill",
			isBillPayment: true,
		};
	}

	// 2. Check for WorldLink / ISP Internet
	if (
		/\b(worldlink|wlink|fiber|internet|subisu|vianet|classictech)\b/i.test(
			combined,
		)
	) {
		const isWl = /\b(worldlink|wlink)\b/i.test(combined);
		const wlBill = bills.find(
			(b) =>
				(isWl && b.type === "worldlink") ||
				b.name.toLowerCase().includes("internet") ||
				b.name.toLowerCase().includes("worldlink"),
		);
		const catId = getBillCategoryId(categories, "worldlink");
		return {
			matchedBill: wlBill,
			categoryId: catId,
			title: wlBill ? `${wlBill.name} Payment` : "Internet Bill Payment",
			isBillPayment: true,
		};
	}

	// 3. Check for Khanepani / Water
	if (/\b(khanepani|water|ktm\s*water)\b/i.test(combined)) {
		const waterBill = bills.find(
			(b) =>
				b.name.toLowerCase().includes("water") ||
				b.name.toLowerCase().includes("khanepani"),
		);
		const catId = getBillCategoryId(categories, "water");
		return {
			matchedBill: waterBill,
			categoryId: catId,
			title: waterBill ? `${waterBill.name} Payment` : "Khanepani Water Bill",
			isBillPayment: true,
		};
	}

	// 4. Check for Telecom / Mobile Topup
	if (/\b(ntc|namaste|ncell|smartcell|topup|recharge)\b/i.test(combined)) {
		const telBill = bills.find(
			(b) =>
				b.name.toLowerCase().includes("ntc") ||
				b.name.toLowerCase().includes("ncell") ||
				b.name.toLowerCase().includes("topup"),
		);
		const catId =
			categories.find(
				(c) =>
					c.name.toLowerCase().includes("phone") ||
					c.name.toLowerCase().includes("telecom") ||
					c.name.toLowerCase().includes("util"),
			)?.id || "cat-5";
		return {
			matchedBill: telBill,
			categoryId: catId,
			title: narration || "Mobile Recharge / Topup",
			isBillPayment: Boolean(telBill),
		};
	}

	// 5. Match against any custom bill in the user's bill list
	const customMatch = bills.find(
		(b) => b.name && combined.includes(b.name.toLowerCase()),
	);
	if (customMatch) {
		const catId = getBillCategoryId(categories, customMatch.type) || "cat-5";
		return {
			matchedBill: customMatch,
			categoryId: catId,
			title: `${customMatch.name} Payment`,
			isBillPayment: true,
		};
	}

	// Fallback: regular wallet transaction
	const generalCat =
		categories.find((c) => c.name.toLowerCase() === "general") || categories[0];
	return {
		matchedBill: undefined,
		categoryId: generalCat?.id || "cat-1",
		title: narration || service || "Wallet Transaction",
		isBillPayment: false,
	};
};

export const getBillCategoryId = (
	cats: Category[],
	billType?: string,
): string => {
	if (!cats || cats.length === 0) return "cat-5";
	if (billType === "nea") {
		const c = cats.find(
			(c) =>
				c.name.toLowerCase().includes("electricity") ||
				c.name.toLowerCase().includes("util") ||
				c.name.toLowerCase().includes("bill"),
		);
		if (c) return c.id;
	} else if (billType === "worldlink") {
		const c = cats.find(
			(c) =>
				c.name.toLowerCase().includes("internet") ||
				c.name.toLowerCase().includes("util") ||
				c.name.toLowerCase().includes("bill"),
		);
		if (c) return c.id;
	}
	const match =
		cats.find(
			(c) =>
				c.name.toLowerCase().includes("bill") ||
				c.name.toLowerCase().includes("util"),
		) ||
		cats.find((c) => c.id === "cat-5") ||
		cats.find((c) => c.type === "expense") ||
		cats[0];
	return match?.id || "cat-5";
};

export const normalizeTxCategoryId = (
	t: any,
	cats: Category[] = STATIC_CATEGORIES,
): string => {
	const isBill = Boolean(
		t.bill_id ||
		(t.title && /nea|worldlink|bill/i.test(t.title)) ||
		(t.note && /auto-synced bill/i.test(t.note)),
	);
	const catId = t.categoryId || t.category_id;
	if (isBill && (catId === "cat-1" || !catId)) {
		const billType =
			t.title?.toLowerCase().includes("worldlink") ? "worldlink"
				: t.title?.toLowerCase().includes("nea") ? "nea"
					: undefined;
		return getBillCategoryId(cats, billType);
	}
	return catId || "cat-1";
};

const fetchWithRetry = async (
	url: string,
	options: RequestInit,
	maxRetries = 2,
	delayMs = 1000,
): Promise<{ ok: boolean; data: any; error?: string }> => {
	for (let attempt = 1; attempt <= maxRetries; attempt++) {
		try {
			const res = await fetch(url, options);
			const data = await res.json().catch(() => ({}));
			if (res.ok && data && data.success !== false) {
				return { ok: true, data };
			}
			if (attempt < maxRetries) {
				await new Promise((resolve) => setTimeout(resolve, delayMs));
			} else {
				return {
					ok: false,
					data,
					error: data?.error || `Request failed with status ${res.status}`,
				};
			}
		} catch (err: any) {
			if (attempt < maxRetries) {
				await new Promise((resolve) => setTimeout(resolve, delayMs));
			} else {
				return {
					ok: false,
					data: null,
					error: err?.message || "Network request failed",
				};
			}
		}
	}
	return { ok: false, data: null, error: "Request failed after retries" };
};

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export const BudgetProvider = ({ children }: { children: ReactNode }) => {
	const [accounts, setAccounts] = useState<Account[]>([]);
	const [categories, setCategories] = useState<Category[]>(STATIC_CATEGORIES);
	const [transactions, setTransactions] = useState<Transaction[]>([]);
	const [budgets, setBudgets] = useState<Budget[]>([]);
	const [savingsGoals, setSavingsGoals] =
		useState<SavingsGoal[]>(STATIC_SAVINGS_GOALS);
	const [bills, setBills] = useState<Bill[]>([]);
	const [loans, setLoans] = useState<LoanRecord[]>([]);
	const [notifications, setNotifications] = useState<AppNotification[]>([]);
	const [pushSubscriptionActive, setPushSubscriptionActive] = useState<boolean>(false);
	const [currency, setCurrencyState] = useState<string>("NPR");
	const [dateSystem, setDateSystemState] = useState<"BS" | "AD">("BS");

	const unreadNotificationsCount = useMemo(
		() => notifications.filter((n) => n.status === "unread").length,
		[notifications],
	);

	// Period / Month Selection State (BS or AD)
	const [selectedYear, setSelectedYear] = useState<number>(() => {
		const now = new Date();
		return dateSystem === "BS" ? adToBs(now).year : now.getFullYear();
	});
	const [selectedMonth, setSelectedMonth] = useState<number>(() => {
		const now = new Date();
		return dateSystem === "BS" ? adToBs(now).month : now.getMonth();
	});

	// Keep period synced when dateSystem toggles
	useEffect(() => {
		const now = new Date();
		if (dateSystem === "BS") {
			const bs = adToBs(now);
			setSelectedYear(bs.year);
			setSelectedMonth(bs.month);
		} else {
			setSelectedYear(now.getFullYear());
			setSelectedMonth(now.getMonth());
		}
	}, [dateSystem]);

	// Earliest recorded transaction boundary
	const earliestRecordedPeriod = useMemo(() => {
		const now = new Date();
		const currentY = dateSystem === "BS" ? adToBs(now).year : now.getFullYear();
		const currentM = dateSystem === "BS" ? adToBs(now).month : now.getMonth();

		if (!transactions || transactions.length === 0) {
			return { year: currentY, month: currentM };
		}

		let earliestDate = now;
		let foundValid = false;

		for (const t of transactions) {
			if (t.date) {
				const d = new Date(t.date);
				if (!isNaN(d.getTime())) {
					if (!foundValid || d.getTime() < earliestDate.getTime()) {
						earliestDate = d;
						foundValid = true;
					}
				}
			}
		}

		if (!foundValid) {
			return { year: currentY, month: currentM };
		}

		if (dateSystem === "BS") {
			const bs = adToBs(earliestDate);
			return { year: bs.year, month: bs.month };
		} else {
			return {
				year: earliestDate.getFullYear(),
				month: earliestDate.getMonth(),
			};
		}
	}, [transactions, dateSystem]);

	const isCurrentMonthSelected = useMemo(() => {
		const now = new Date();
		if (dateSystem === "BS") {
			const bs = adToBs(now);
			return bs.year === selectedYear && bs.month === selectedMonth;
		} else {
			return (
				now.getFullYear() === selectedYear && now.getMonth() === selectedMonth
			);
		}
	}, [dateSystem, selectedYear, selectedMonth]);

	const selectedMonthLabel = useMemo(() => {
		return getMonthYearLabel(selectedYear, selectedMonth, dateSystem);
	}, [selectedYear, selectedMonth, dateSystem]);

	const availableYears = useMemo(() => {
		const now = new Date();
		const currentY = dateSystem === "BS" ? adToBs(now).year : now.getFullYear();
		const startY = Math.min(earliestRecordedPeriod.year, currentY);
		const endY = Math.max(earliestRecordedPeriod.year, currentY);

		const years: number[] = [];
		for (let y = startY; y <= endY; y++) {
			years.push(y);
		}
		return years;
	}, [dateSystem, earliestRecordedPeriod]);

	const availableMonths = useMemo(() => {
		return Array.from({ length: 12 }, (_, i) => {
			const isBeforeEarliest =
				selectedYear === earliestRecordedPeriod.year &&
				i < earliestRecordedPeriod.month;
			return {
				value: i,
				label: getMonthName(i, dateSystem, false),
				shortLabel: getMonthName(i, dateSystem, true),
				disabled: isBeforeEarliest,
			};
		});
	}, [dateSystem, selectedYear, earliestRecordedPeriod]);

	const canGoPreviousMonth = useMemo(() => {
		if (selectedYear > earliestRecordedPeriod.year) return true;
		if (
			selectedYear === earliestRecordedPeriod.year &&
			selectedMonth > earliestRecordedPeriod.month
		)
			return true;
		return false;
	}, [selectedYear, selectedMonth, earliestRecordedPeriod]);

	const canGoNextMonth = useMemo(() => {
		return true;
	}, []);

	const setSelectedPeriod = (year: number, month: number) => {
		setSelectedYear(year);
		setSelectedMonth(month);
	};

	const handleSetSelectedYear = (year: number) => {
		setSelectedYear(year);
		if (
			year === earliestRecordedPeriod.year &&
			selectedMonth < earliestRecordedPeriod.month
		) {
			setSelectedMonth(earliestRecordedPeriod.month);
		}
	};

	const goToPreviousMonth = () => {
		if (!canGoPreviousMonth) return;
		const prev = getPreviousMonthYear(selectedYear, selectedMonth);
		if (
			prev.year < earliestRecordedPeriod.year ||
			(prev.year === earliestRecordedPeriod.year &&
				prev.month < earliestRecordedPeriod.month)
		) {
			setSelectedYear(earliestRecordedPeriod.year);
			setSelectedMonth(earliestRecordedPeriod.month);
			return;
		}
		setSelectedYear(prev.year);
		setSelectedMonth(prev.month);
	};

	const goToNextMonth = () => {
		const next = getNextMonthYear(selectedYear, selectedMonth);
		setSelectedYear(next.year);
		setSelectedMonth(next.month);
	};

	const resetToCurrentMonth = () => {
		const now = new Date();
		if (dateSystem === "BS") {
			const bs = adToBs(now);
			setSelectedYear(bs.year);
			setSelectedMonth(bs.month);
		} else {
			setSelectedYear(now.getFullYear());
			setSelectedMonth(now.getMonth());
		}
	};

	const neaSettings = useMemo(() => {
		const bill = bills.find((b) => b.type === "nea");
		return bill?.credentials ? (bill.credentials as any) : null;
	}, [bills]);

	const worldlinkSettings = useMemo(() => {
		const bill = bills.find((b) => b.type === "worldlink");
		return bill?.credentials ? (bill.credentials as any) : null;
	}, [bills]);
	const [isSupabaseConnected, setIsSupabaseConnected] =
		useState<boolean>(false);
	const [isLoading, setIsLoading] = useState<boolean>(true);
	const [user, setUser] = useState<UserProfile | null>(null);

	const [neaDataList, setNeaDataList] = useState<any>(null);
	const [loadingNea, setLoadingNea] = useState<boolean>(false);
	const [neaError, setNeaError] = useState<string>("");

	const [worldlinkDataList, setWorldlinkDataList] = useState<any>(null);
	const [loadingWorldlink, setLoadingWorldlink] = useState<boolean>(false);
	const [worldlinkError, setWorldlinkError] = useState<string>("");

	const [meroShareAccounts, setMeroShareAccounts] = useState<
		MeroShareAccount[]
	>([]);
	const [activeMeroShareAccountId, setActiveMeroShareAccountId] = useState<
		string | null
	>(null);
	const [rawMeroShareData, setRawMeroShareData] = useState<any>(null);
	const [loadingMeroShare, setLoadingMeroShare] = useState<boolean>(false);
	const [meroShareError, setMeroShareError] = useState<string>("");

	const neaInFlightRef = useRef<Promise<{
		success: boolean;
		error?: string;
		data?: any;
	}> | null>(null);
	const worldlinkInFlightRef = useRef<Promise<{
		success: boolean;
		error?: string;
		data?: any;
	}> | null>(null);
	const meroShareInFlightRef = useRef<Promise<{
		success: boolean;
		error?: string;
		data?: any;
	}> | null>(null);
	const initialSyncRanRef = useRef<boolean>(false);

	const [isAmountHidden, setIsAmountHidden] = useState(false);
	const hideAmountMutationPendingRef = useRef<boolean>(false);

	const readPersistedHideAmount = (): boolean | null => {
		if (typeof window === "undefined") return null;
		try {
			const stored = localStorage.getItem("bachat_hide_amount");
			if (stored === "true") return true;
			if (stored === "false") return false;
		} catch {}
		try {
			const match = document.cookie.match(/(?:^|;\s*)bachat_hide_amount=(true|false)/);
			if (match) return match[1] === "true";
		} catch {}
		return null;
	};

	const writePersistedHideAmount = (val: boolean) => {
		if (typeof window === "undefined") return;
		try {
			localStorage.setItem("bachat_hide_amount", String(val));
		} catch {}
		try {
			document.cookie = `bachat_hide_amount=${String(val)}; max-age=31536000; path=/; SameSite=Lax`;
		} catch {}
	};

	const { data: session, status } = useSession();

	const updateUserProfile = (updates: Partial<UserProfile>) => {
		setUser((prev) => (prev ? { ...prev, ...updates } : prev));
	};

	const toggleAmountHidden = () => {
		const newVal = !isAmountHidden;
		setIsAmountHidden(newVal);
		writePersistedHideAmount(newVal);
		if (session?.user) {
			hideAmountMutationPendingRef.current = true;
			void syncMutation("updateSettings", { isAmountHidden: newVal }).finally(
				() => {
					hideAmountMutationPendingRef.current = false;
				},
			);
		}
	};

	const fetchBachatData = async () => {
		try {
			if (session?.user) {
				setUser({
					id: session.user.id || "",
					email: session.user.email || "",
					full_name:
						session.user.name || session.user.email?.split("@")[0] || "User",
					role: "Super Admin",
					currency: "NPR",
				});

				// Fetch fresh user profile details
				try {
					const profileRes = await fetch("/api/v1/user/profile");
					if (profileRes.status === 401 || profileRes.status === 403) {
						console.warn("Session expired or unauthorized, signing out...");
						await safeSignOut("/login");
						return;
					}
					if (profileRes.ok) {
						const { user: latestUser } = await profileRes.json();
						setUser((prev) =>
							prev ?
								{
									...prev,
									full_name: latestUser.name || prev.full_name,
									avatar_url: latestUser.image,
									phone: latestUser.phone,
								}
								: prev,
						);
					}
				} catch (e) {
					console.error("Failed to fetch user profile:", e);
				}

				const res = await fetch("/api/v1/sync");
				if (res.status === 401 || res.status === 403) {
					console.warn(
						"Session expired or unauthorized during sync, signing out...",
					);
					await safeSignOut("/login");
					return;
				}
				const data = await res.json();
				if (res.ok) {
					if (data.accounts)
						setAccounts(
							data.accounts.map((a: any) => ({
								id: a.id,
								name: a.name,
								type: a.type,
								balance: Number(a.balance),
								currency: a.currency,
								color: a.color,
								icon: a.icon,
								account_number: a.account_number,
								created_at: a.created_at,
								provider: a.provider,
								token: a.token,
								deviceId: a.deviceId,
								idx: a.idx,
								lastSyncedAt: a.lastSyncedAt,
								rawDetails: a.rawDetails,
							})),
						);
					if (data.transactions)
						setTransactions(
							deduplicateTransactions(
								data.transactions
									.filter((t: any) => t.status !== "declined")
									.map((t: any) => ({
									id: t.id,
									account_id: t.accountId,
									category_id: normalizeTxCategoryId(
										t,
										data.categories || STATIC_CATEGORIES,
									),
									type: t.type,
									amount: Number(t.amount),
									title: t.title,
									vendor_name: t.vendor_name,
									service_category: t.service_category,
									status: t.status,
									note: t.note,
									date: t.date,
									merchant_txn_id: t.merchant_txn_id,
									bill_id: t.bill_id,
									created_at: t.created_at,
								})),
							),
						);
					if (data.categories) {
						const categoryMap = new Map<string, Category>();
						STATIC_CATEGORIES.forEach((c) => categoryMap.set(c.id, c));
						data.categories.forEach((c: any) => categoryMap.set(c.id, c));
						setCategories(Array.from(categoryMap.values()));
					} else {
						setCategories(STATIC_CATEGORIES);
					}
					if (data.budgets && data.budgets.length > 0) {
						setBudgets(
							data.budgets.map((b: any) => ({
								id: b.id,
								category_id: b.categoryId || b.category_id,
								categoryId: b.categoryId || b.category_id,
								amount_limit: Number(b.amount_limit),
								period: b.period || "monthly",
							})),
						);
					}
					if (data.savingsGoals && data.savingsGoals.length > 0)
						setSavingsGoals(data.savingsGoals);
					if (data.bills) setBills(data.bills);
					if (data.loans) {
						setLoans(
							data.loans.map((l: any) => ({
								id: l.id,
								direction: l.direction,
								person_name: l.person_name,
								amount: Number(l.amount),
								balance: Number(l.balance),
								description: l.description || undefined,
								due_date: l.due_date || undefined,
								settled_date: l.settled_date || undefined,
								account_id: l.account_id || undefined,
								document_url: l.document_url || undefined,
								is_settled: Boolean(l.is_settled),
								created_at: l.created_at || new Date().toISOString(),
							})),
						);
					}
					if (data.settings) {
						setCurrencyState(data.settings.currency || "NPR");
						if (
							data.settings.dateSystem === "BS" ||
							data.settings.dateSystem === "AD"
						) {
							setDateSystemState(data.settings.dateSystem as "BS" | "AD");
						}
						if (
							typeof data.settings.isAmountHidden === "boolean" &&
							!hideAmountMutationPendingRef.current
						) {
							setIsAmountHidden(data.settings.isAmountHidden);
							writePersistedHideAmount(data.settings.isAmountHidden);
						}
					}
					if (data.meroShareAccounts && data.meroShareAccounts.length > 0) {
						setMeroShareAccounts(data.meroShareAccounts);
						if (!activeMeroShareAccountId) {
							setActiveMeroShareAccountId(data.meroShareAccounts[0].id);
						}
					}
					setIsSupabaseConnected(true);
				}
			} else {
				setUser(null);
				const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
				if (saved) {
					const parsed = JSON.parse(saved);
					if (parsed.accounts) setAccounts(parsed.accounts);
					if (parsed.transactions)
						setTransactions(
							deduplicateTransactions(
								parsed.transactions
									.filter((t: any) => t.status !== "declined")
									.map((t: any) => ({
									...t,
									category_id: normalizeTxCategoryId(
										t,
										parsed.categories || STATIC_CATEGORIES,
									),
								})),
							),
						);
					if (parsed.categories) {
						const categoryMap = new Map<string, Category>();
						STATIC_CATEGORIES.forEach((c) => categoryMap.set(c.id, c));
						parsed.categories.forEach((c: any) => categoryMap.set(c.id, c));
						setCategories(Array.from(categoryMap.values()));
					} else {
						setCategories(STATIC_CATEGORIES);
					}
					if (parsed.budgets) setBudgets(parsed.budgets);
					if (parsed.savingsGoals) setSavingsGoals(parsed.savingsGoals);
					if (parsed.bills) setBills(parsed.bills);
					if (parsed.loans) setLoans(parsed.loans);
				} else {
					setCategories(STATIC_CATEGORIES);
				}
			}
		} catch (err) {
			console.warn("Offline mode for Bachat state:", err);
		} finally {
			setIsLoading(false);
		}
	};

	const refreshData = async () => {
		await fetchBachatData();
	};

	// Restore hide/unhide preference immediately on mount & keep tabs in sync
	useEffect(() => {
		const persisted = readPersistedHideAmount();
		if (persisted !== null) {
			setIsAmountHidden(persisted);
		}
		const handleStorage = (e: StorageEvent) => {
			if (e.key === "bachat_hide_amount") {
				if (e.newValue === "true") setIsAmountHidden(true);
				else if (e.newValue === "false") setIsAmountHidden(false);
			}
		};
		window.addEventListener("storage", handleStorage);
		return () => window.removeEventListener("storage", handleStorage);
	}, []);

	// Initialize and check Database
	useEffect(() => {
		// Load dateSystem preference
		const storedDateSys = localStorage.getItem("bachat_date_system");
		if (storedDateSys === "BS" || storedDateSys === "AD") {
			setDateSystemState(storedDateSys as "BS" | "AD");
		}

		if (status !== "loading") {
			fetchBachatData();
		}
	}, [session, status]);

	// Save state to local storage
	useEffect(() => {
		if (!isLoading) {
			localStorage.setItem(
				LOCAL_STORAGE_KEY,
				JSON.stringify({
					accounts,
					categories,
					transactions: deduplicateTransactions(transactions),
					budgets,
					savingsGoals,
					bills,
				}),
			);
		}
	}, [
		accounts,
		categories,
		transactions,
		budgets,
		savingsGoals,
		bills,
		isLoading,
	]);

	const fetchNeaData = async (
		force: boolean = false,
	): Promise<{ success: boolean; error?: string; data?: any }> => {
		if (
			!neaSettings?.location ||
			!neaSettings?.sc_no ||
			!neaSettings?.consumer_id
		)
			return { success: false, error: "Missing NEA credentials" };
		if (neaDataList && !force) return { success: true, data: neaDataList[0] };
		if (neaInFlightRef.current && !force) return neaInFlightRef.current;

		const run = async () => {
			setLoadingNea(true);
			try {
				const {
					ok,
					data: result,
					error,
				} = await fetchWithRetry(
					"/api/v1/nea-bill",
					{
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify(neaSettings),
					},
					2,
					1000,
				);

				if (ok && result?.success) {
					setNeaError("");
					setNeaDataList([result]);

					const nowIso = new Date().toISOString();
					const neaBill = bills.find((b) => b.type === "nea");
					setBills((prev) =>
						prev.map((b) =>
							b.type === "nea" ?
								{
									...b,
									lastSyncedAt: nowIso,
									amount: result.payableAmount ?? b.amount,
									customerName:
										result.customerName && result.customerName !== "Unknown" ?
											result.customerName
											: b.customerName,
								}
								: b,
						),
					);
					if (neaBill) {
						syncMutation("upsertBill", {
							...neaBill,
							lastSyncedAt: nowIso,
							amount: result.payableAmount ?? neaBill.amount,
							customerName:
								result.customerName && result.customerName !== "Unknown" ?
									result.customerName
									: neaBill.customerName,
						}).catch(() => { });
					}

					// Fetch complete year history sequentially in background for bill analysis
					try {
						const year = new Date().getFullYear();
						const histRes = await fetch("/api/v1/nea-bill/history", {
							method: "POST",
							headers: { "Content-Type": "application/json" },
							body: JSON.stringify({
								...neaSettings,
								fromDate: `01/01/${year}`,
								toDate: `12/31/${year}`,
							}),
						});
						const histResult = await histRes.json().catch(() => ({}));
						if (
							histRes.ok &&
							histResult.success &&
							histResult.history?.length > 0
						) {
							setNeaDataList([{ ...result, history: histResult.history }]);
						}
					} catch (e) {
						console.warn("NEA history fetch skipped or failed", e);
					}
					return { success: true, data: result };
				} else {
					const errMsg = error || result?.error || "Failed to fetch NEA data";
					if (!neaDataList) {
						setNeaError(errMsg);
					}
					return { success: false, error: errMsg };
				}
			} catch (err: any) {
				const errMsg =
					err.message || "An error occurred while fetching NEA data.";
				if (!neaDataList) {
					setNeaError(errMsg);
				}
				return { success: false, error: errMsg };
			} finally {
				setLoadingNea(false);
				neaInFlightRef.current = null;
			}
		};

		neaInFlightRef.current = run();
		return neaInFlightRef.current;
	};

	const fetchWorldlinkData = async (
		force: boolean = false,
	): Promise<{ success: boolean; error?: string; data?: any }> => {
		if (!worldlinkSettings?.username)
			return { success: false, error: "Missing WorldLink username" };
		if (worldlinkDataList && !force)
			return { success: true, data: worldlinkDataList[0] };
		if (worldlinkInFlightRef.current && !force)
			return worldlinkInFlightRef.current;

		const run = async () => {
			setLoadingWorldlink(true);
			try {
				const {
					ok,
					data: result,
					error,
				} = await fetchWithRetry(
					"/api/v1/worldlink",
					{
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify(worldlinkSettings),
					},
					2,
					1500,
				);

				if (ok && result?.success) {
					setWorldlinkError("");
					setWorldlinkDataList([result]);

					const nowIso = new Date().toISOString();
					const wlBill = bills.find((b) => b.type === "worldlink");
					setBills((prev) =>
						prev.map((b) =>
							b.type === "worldlink" ?
								{
									...b,
									lastSyncedAt: nowIso,
								}
								: b,
						),
					);
					if (wlBill) {
						syncMutation("upsertBill", {
							...wlBill,
							lastSyncedAt: nowIso,
						}).catch(() => { });
					}
					return { success: true, data: result };
				} else {
					const errMsg =
						error || result?.error || "Failed to fetch WorldLink data";
					if (!worldlinkDataList) {
						setWorldlinkError(errMsg);
					}
					return { success: false, error: errMsg };
				}
			} catch (err: any) {
				const errMsg =
					err.message || "An error occurred while fetching WorldLink data.";
				if (!worldlinkDataList) {
					setWorldlinkError(errMsg);
				}
				return { success: false, error: errMsg };
			} finally {
				setLoadingWorldlink(false);
				worldlinkInFlightRef.current = null;
			}
		};

		worldlinkInFlightRef.current = run();
		return worldlinkInFlightRef.current;
	};

	const activeMeroShareAccount = useMemo(() => {
		if (activeMeroShareAccountId && activeMeroShareAccountId !== "all") {
			return (
				meroShareAccounts.find((a) => a.id === activeMeroShareAccountId) ||
				meroShareAccounts[0] ||
				null
			);
		}
		return meroShareAccounts[0] || null;
	}, [meroShareAccounts, activeMeroShareAccountId]);

	const meroShareSettings = useMemo(() => {
		if (!activeMeroShareAccount) return null;
		return {
			clientId: activeMeroShareAccount.dpId,
			username: activeMeroShareAccount.username,
			password: activeMeroShareAccount.password,
		};
	}, [activeMeroShareAccount]);

	const meroShareData = useMemo(() => {
		if (meroShareAccounts.length === 0) return rawMeroShareData;

		if (activeMeroShareAccountId && activeMeroShareAccountId !== "all") {
			const target = meroShareAccounts.find(
				(a) => a.id === activeMeroShareAccountId,
			);
			return target?.cachedPortfolio || rawMeroShareData;
		}

		// Aggregated multi-account portfolio
		let totalValueAsOfLastTransactionPrice = 0;
		let totalValueAsOfPreviousClosingPrice = 0;
		const combinedHoldingsMap = new Map<string, any>();

		meroShareAccounts.forEach((acc) => {
			const p = acc.cachedPortfolio;
			if (!p) return;
			totalValueAsOfLastTransactionPrice += Number(
				p.totalValueAsOfLastTransactionPrice || 0,
			);
			totalValueAsOfPreviousClosingPrice += Number(
				p.totalValueAsOfPreviousClosingPrice || 0,
			);

			if (Array.isArray(p.meroShareMyPortfolio)) {
				p.meroShareMyPortfolio.forEach((h: any) => {
					const script = h.script;
					if (combinedHoldingsMap.has(script)) {
						const existing = combinedHoldingsMap.get(script);
						const currBal =
							Number(existing.currentBalance || 0) +
							Number(h.currentBalance || 0);
						const valLast =
							Number(existing.valueAsOfLastTransactionPrice || 0) +
							Number(h.valueAsOfLastTransactionPrice || 0);
						const valPrev =
							Number(existing.valueAsOfPreviousClosingPrice || 0) +
							Number(h.valueAsOfPreviousClosingPrice || 0);
						combinedHoldingsMap.set(script, {
							...existing,
							currentBalance: currBal,
							valueAsOfLastTransactionPrice: valLast,
							valueAsOfPreviousClosingPrice: valPrev,
							accounts: [
								...(existing.accounts || [existing.accountName || "Demat"]),
								acc.accountName || "Demat",
							],
						});
					} else {
						combinedHoldingsMap.set(script, {
							...h,
							accountName: acc.accountName || "Demat",
							accounts: [acc.accountName || "Demat"],
						});
					}
				});
			}
		});

		if (totalValueAsOfLastTransactionPrice === 0 && rawMeroShareData) {
			return rawMeroShareData;
		}

		return {
			totalValueAsOfLastTransactionPrice,
			totalValueAsOfPreviousClosingPrice,
			meroShareMyPortfolio: Array.from(combinedHoldingsMap.values()),
			accountsCount: meroShareAccounts.length,
		};
	}, [meroShareAccounts, activeMeroShareAccountId, rawMeroShareData]);

	const addMeroShareAccount = async (
		accountData: Omit<MeroShareAccount, "id"> & { id?: string },
	) => {
		const id =
			accountData.id ||
			`ms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
		const newAcc: MeroShareAccount = {
			...accountData,
			id,
			created_at: (accountData as any).created_at || new Date().toISOString(),
		};
		setMeroShareAccounts((prev) => {
			const idx = prev.findIndex(
				(a) =>
					a.id === id ||
					(a.dpId === newAcc.dpId && a.username === newAcc.username),
			);
			if (idx >= 0) {
				const updated = [...prev];
				updated[idx] = { ...prev[idx], ...newAcc };
				return updated;
			}
			return [...prev, newAcc];
		});
		setActiveMeroShareAccountId(id);
		await syncMutation("upsertMeroShareAccount", newAcc);
		return newAcc;
	};

	const updateMeroShareAccount = async (
		id: string,
		updates: Partial<MeroShareAccount>,
	) => {
		setMeroShareAccounts((prev) =>
			prev.map((a) => (a.id === id ? { ...a, ...updates } : a)),
		);
		const target = meroShareAccounts.find((a) => a.id === id);
		if (target) {
			await syncMutation("upsertMeroShareAccount", {
				...target,
				...updates,
			});
		}
	};

	const deleteMeroShareAccount = async (id: string) => {
		setMeroShareAccounts((prev) => prev.filter((a) => a.id !== id));
		if (activeMeroShareAccountId === id) {
			setActiveMeroShareAccountId(null);
		}
		await syncMutation("deleteMeroShareAccount", { id });
	};

	const fetchMeroShareData = async (
		accountIdOrForce?: string | boolean,
		forceParam: boolean = false,
	): Promise<{ success: boolean; error?: string; data?: any }> => {
		const accountId =
			typeof accountIdOrForce === "string" ? accountIdOrForce : undefined;
		const force =
			typeof accountIdOrForce === "boolean" ? accountIdOrForce : forceParam;

		if (meroShareAccounts.length === 0 && !meroShareSettings) {
			return {
				success: false,
				error: "No MeroShare accounts configured",
			};
		}
		if (meroShareData && !force && !accountId)
			return { success: true, data: meroShareData };
		if (meroShareInFlightRef.current && !force && !accountId)
			return meroShareInFlightRef.current;

		const run = async () => {
			setLoadingMeroShare(true);
			setMeroShareError("");
			try {
				const queryParam =
					accountId && accountId !== "all" ? `?accountId=${accountId}` : "";
				const res = await fetch(`/api/v1/meroshare${queryParam}`);
				const result = await res.json().catch(() => ({}));
				if (res.ok && result && !result.error) {
					setMeroShareError("");
					if (Array.isArray(result.accounts)) {
						setMeroShareAccounts(result.accounts);
					}
					setRawMeroShareData(result);
					return { success: true, data: result };
				} else {
					const err = result?.error || "Failed to fetch MeroShare portfolio";
					if (
						!err.toLowerCase().includes("not configured") &&
						!err.toLowerCase().includes("no meroshare")
					) {
						setMeroShareError(err);
					}
					return { success: false, error: err };
				}
			} catch (err: any) {
				const errMsg =
					err.message || "An error occurred while fetching MeroShare data.";
				if (!meroShareData) {
					setMeroShareError(errMsg);
				}
				return { success: false, error: errMsg };
			} finally {
				setLoadingMeroShare(false);
				meroShareInFlightRef.current = null;
			}
		};

		meroShareInFlightRef.current = run();
		return meroShareInFlightRef.current;
	};

	// Single-run sequential initial fetch when the site loads (one at a time)
	useEffect(() => {
		if (isLoading) return;

		const runSequentialInitialFetch = async () => {
			if (initialSyncRanRef.current) return;

			const hasNea = Boolean(
				neaSettings?.location && neaSettings?.sc_no && neaSettings?.consumer_id,
			);
			const hasWl = Boolean(worldlinkSettings?.username);
			const hasMs = Boolean(
				meroShareSettings?.clientId && meroShareSettings?.username,
			);

			if (!hasNea && !hasWl && !hasMs) return;
			initialSyncRanRef.current = true;

			// 1. Fetch NEA first (one at a time)
			if (hasNea && !neaDataList) {
				try {
					await fetchNeaData(false);
				} catch (e) {
					console.warn("Initial NEA fetch error:", e);
				}
			}

			// 2. Fetch WorldLink next (one at a time, sequential)
			if (hasWl && !worldlinkDataList) {
				try {
					await fetchWorldlinkData(false);
				} catch (e) {
					console.warn("Initial WorldLink fetch error:", e);
				}
			}

			// 3. Fetch MeroShare sequentially
			if (hasMs && !meroShareData) {
				try {
					await fetchMeroShareData(false);
				} catch (e) {
					console.warn("Initial MeroShare fetch error:", e);
				}
			}
		};

		runSequentialInitialFetch();
	}, [isLoading, neaSettings, worldlinkSettings, meroShareSettings]);

	// Derived Financial Summary for Selected Month
	const summary = useMemo<FinancialSummary>(() => {
		const totalBalance = accounts.reduce((sum, acc) => sum + acc.balance, 0);

		const prevPeriod = getPreviousMonthYear(selectedYear, selectedMonth);
		const prevYear = prevPeriod.year;
		const prevMonth = prevPeriod.month;

		const getTxPeriod = (txDateStr: string) => {
			if (dateSystem === "BS") {
				const bs = adToBs(txDateStr);
				return { year: bs.year, month: bs.month };
			} else {
				if (typeof txDateStr === 'string') {
					const datePart = txDateStr.split('T')[0];
					const match = datePart.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
					if (match) {
						const y = parseInt(match[1], 10);
						const m = parseInt(match[2], 10);
						if (y >= 2070 && y <= 2099) {
							const ad = bsToAd(y, m - 1, parseInt(match[3], 10));
							return { year: ad.getFullYear(), month: ad.getMonth() };
						}
						return { year: y, month: m - 1 };
					}
				}
				const d = new Date(txDateStr);
				return { year: d.getFullYear(), month: d.getMonth() };
			}
		};

		const matchesSelectedMonth = (txDateStr: string) => {
			const p = getTxPeriod(txDateStr);
			return p.year === selectedYear && p.month === selectedMonth;
		};

		const matchesPrevMonth = (txDateStr: string) => {
			const p = getTxPeriod(txDateStr);
			return p.year === prevYear && p.month === prevMonth;
		};

		const monthlyIncome = transactions
			.filter(
				(tx) =>
					isIncomeTransaction(tx, categories) &&
					matchesSelectedMonth(tx.date),
			)
			.reduce((sum, tx) => sum + tx.amount, 0);

		const monthlyExpenses = transactions
			.filter(
				(tx) =>
					isExpenseTransaction(tx, categories) &&
					matchesSelectedMonth(tx.date),
			)
			.reduce((sum, tx) => sum + tx.amount, 0);

		const previousMonthIncome = transactions
			.filter(
				(tx) =>
					isIncomeTransaction(tx, categories) &&
					matchesPrevMonth(tx.date),
			)
			.reduce((sum, tx) => sum + tx.amount, 0);

		const previousMonthExpenses = transactions
			.filter(
				(tx) =>
					isExpenseTransaction(tx, categories) &&
					matchesPrevMonth(tx.date),
			)
			.reduce((sum, tx) => sum + tx.amount, 0);

		const previousMonthNetSavings = previousMonthIncome - previousMonthExpenses;

		const incomeChangePercentage =
			previousMonthIncome > 0 ?
				Math.round(
					((monthlyIncome - previousMonthIncome) / previousMonthIncome) * 100,
				)
				: monthlyIncome > 0 ? 100
					: 0;

		const expenseChangePercentage =
			previousMonthExpenses > 0 ?
				Math.round(
					((monthlyExpenses - previousMonthExpenses) / previousMonthExpenses) *
					100,
				)
				: monthlyExpenses > 0 ? 100
					: 0;

		const netSavings = monthlyIncome - monthlyExpenses;
		const savingsRate =
			monthlyIncome > 0 ?
				Math.max(0, Math.round((netSavings / monthlyIncome) * 100 * 10) / 10)
				: 0;

		const totalExpensesVolume = transactions
			.filter((tx) => isExpenseTransaction(tx, categories))
			.reduce((sum, tx) => sum + tx.amount, 0);

		const paidBillsCount = transactions.filter(
			(t) => t.status === "paid" && matchesSelectedMonth(t.date),
		).length;
		const pendingBillsCount = transactions.filter(
			(t) => t.status === "pending",
		).length;

		const upcomingPaymentsAmount = transactions
			.filter((t) => t.status === "pending" || t.status === "overdue")
			.reduce((sum, tx) => sum + tx.amount, 0);

		const newVendorsCount = new Set(
			transactions
				.filter((tx) => tx.vendor_name && matchesSelectedMonth(tx.date))
				.map((tx) => tx.vendor_name),
		).size;

		return {
			totalBalance,
			monthlyIncome: monthlyIncome || 0,
			monthlyExpenses: monthlyExpenses || 0,
			totalExpensesVolume,
			netSavings,
			savingsRate,
			paidBillsCount,
			pendingBillsCount,
			upcomingPaymentsAmount,
			newVendorsCount,
			previousMonthIncome,
			previousMonthExpenses,
			previousMonthNetSavings,
			incomeChangePercentage,
			expenseChangePercentage,
			selectedMonthLabel,
		};
	}, [
		accounts,
		transactions,
		categories,
		dateSystem,
		selectedYear,
		selectedMonth,
		selectedMonthLabel,
	]);

	// Derived Category Expense Summary for Selected Month
	const categoryExpenses = useMemo<CategoryExpenseSummary[]>(() => {
		const currentMonthMap: Record<string, number> = {};
		const lastMonthMap: Record<string, number> = {};

		const prevPeriod = getPreviousMonthYear(selectedYear, selectedMonth);
		const lastMonthYear = prevPeriod.year;
		const lastMonth = prevPeriod.month;

		const getTxPeriod = (txDateStr: string) => {
			if (dateSystem === "BS") {
				const bs = adToBs(txDateStr);
				return { year: bs.year, month: bs.month };
			} else {
				if (typeof txDateStr === 'string') {
					const datePart = txDateStr.split('T')[0];
					const match = datePart.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
					if (match) {
						const y = parseInt(match[1], 10);
						const m = parseInt(match[2], 10);
						if (y >= 2070 && y <= 2099) {
							const ad = bsToAd(y, m - 1, parseInt(match[3], 10));
							return { year: ad.getFullYear(), month: ad.getMonth() };
						}
						return { year: y, month: m - 1 };
					}
				}
				const d = new Date(txDateStr);
				return { year: d.getFullYear(), month: d.getMonth() };
			}
		};

		transactions.forEach((tx) => {
			if (isSelfTransferTransaction(tx, categories)) return;
			if (isExpenseTransaction(tx, categories)) {
				const rawCatId = tx.category_id || (tx as any).categoryId;
				const matchedCat = categories.find(
					(c) =>
						c.id === rawCatId ||
						c.name.toLowerCase() === (rawCatId || "").toLowerCase() ||
						c.name.toLowerCase() === (tx.service_category || "").toLowerCase() ||
						(rawCatId === "cat-19" && c.name.toLowerCase() === "transfer") ||
						(rawCatId === "cat-3" && c.name.toLowerCase() === "transport") ||
						(rawCatId === "cat-1" && c.name.toLowerCase() === "food") ||
						(rawCatId === "cat-5" && c.name.toLowerCase() === "bills") ||
						(rawCatId === "cat-16" && c.name.toLowerCase() === "other expenses"),
				);
				const key = matchedCat ? matchedCat.id : (rawCatId || "cat-16");

				const p = getTxPeriod(tx.date);

				if (p.year === selectedYear && p.month === selectedMonth) {
					currentMonthMap[key] = (currentMonthMap[key] || 0) + tx.amount;
				} else if (p.year === lastMonthYear && p.month === lastMonth) {
					lastMonthMap[key] = (lastMonthMap[key] || 0) + tx.amount;
				}
			}
		});

		const totalExp =
			Object.values(currentMonthMap).reduce((a, b) => a + b, 0) || 1;

		const categoryList = [...categories];
		// If any category key from transactions is not present, create a fallback category object
		Object.keys(currentMonthMap).forEach((k) => {
			if (!categoryList.some((c) => c.id === k)) {
				categoryList.push({
					id: k,
					name: k.startsWith("cat-") ? k : k.charAt(0).toUpperCase() + k.slice(1),
					type: "expense",
					color: "#64748b",
					icon: "Tag",
					is_default: false,
				});
			}
		});

		return categoryList
			.filter((cat) => {
				if (isSelfTransferCategory(cat.id, cat.name)) return false;
				return cat.type === "expense" || (currentMonthMap[cat.id] || 0) > 0;
			})
			.map((cat) => {
				const amount = currentMonthMap[cat.id] || 0;
				const lastAmount = lastMonthMap[cat.id] || 0;

				let changePercentage = 0;
				if (lastAmount > 0) {
					changePercentage =
						Math.round(((amount - lastAmount) / lastAmount) * 100 * 10) / 10;
				} else if (amount > 0) {
					changePercentage = 100;
				}

				const budgetObj = budgets.find(
					(b) => (b.category_id || (b as any).categoryId) === cat.id,
				);
				const budgetLimit = budgetObj ? budgetObj.amount_limit : undefined;

				return {
					categoryId: cat.id,
					categoryName: cat.name,
					color: cat.color,
					icon: cat.icon,
					amount,
					percentage: totalExp > 1 ? Math.round((amount / totalExp) * 100) : 0,
					changePercentage,
					budgetLimit,
				};
			})
			.sort((a, b) => b.amount - a.amount);
	}, [
		categories,
		transactions,
		budgets,
		dateSystem,
		selectedYear,
		selectedMonth,
	]);

	const monthlyTrends = useMemo<MonthlyTrend[]>(() => {
		const trendList: MonthlyTrend[] = [];
		const monthlyData: Record<string, { income: number; expense: number }> = {};

		const getTxPeriod = (txDateStr: string) => {
			if (dateSystem === "BS") {
				const bs = adToBs(txDateStr);
				return { year: bs.year, month: bs.month };
			} else {
				if (typeof txDateStr === 'string') {
					const datePart = txDateStr.split('T')[0];
					const match = datePart.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
					if (match) {
						const y = parseInt(match[1], 10);
						const m = parseInt(match[2], 10);
						if (y >= 2070 && y <= 2099) {
							const ad = bsToAd(y, m - 1, parseInt(match[3], 10));
							return { year: ad.getFullYear(), month: ad.getMonth() };
						}
						return { year: y, month: m - 1 };
					}
				}
				const d = new Date(txDateStr);
				return { year: d.getFullYear(), month: d.getMonth() };
			}
		};

		transactions.forEach((tx) => {
			if (isSelfTransferTransaction(tx, categories)) return;
			const p = getTxPeriod(tx.date);
			const key = `${p.year}-${p.month}`;
			if (!monthlyData[key]) monthlyData[key] = { income: 0, expense: 0 };
			if (isIncomeTransaction(tx, categories)) monthlyData[key].income += tx.amount;
			if (isExpenseTransaction(tx, categories)) {
				monthlyData[key].expense += tx.amount;
			}
		});

		// 6-month rolling window leading up to selectedYear and selectedMonth
		if (dateSystem === "BS") {
			for (let i = 5; i >= 0; i--) {
				let targetMonth = selectedMonth - i;
				let targetYear = selectedYear;
				while (targetMonth < 0) {
					targetMonth += 12;
					targetYear -= 1;
				}
				const key = `${targetYear}-${targetMonth}`;
				const data = monthlyData[key] || { income: 0, expense: 0 };
				trendList.push({
					month: NEPALI_MONTHS_EN[targetMonth],
					income: data.income,
					expense: data.expense,
					savings: data.income - data.expense,
				});
			}
		} else {
			for (let i = 5; i >= 0; i--) {
				let targetMonth = selectedMonth - i;
				let targetYear = selectedYear;
				while (targetMonth < 0) {
					targetMonth += 12;
					targetYear -= 1;
				}
				const key = `${targetYear}-${targetMonth}`;
				const data = monthlyData[key] || { income: 0, expense: 0 };
				trendList.push({
					month: ENGLISH_MONTHS[targetMonth],
					income: data.income,
					expense: data.expense,
					savings: data.income - data.expense,
				});
			}
		}

		return trendList;
	}, [transactions, categories, dateSystem, selectedYear, selectedMonth]);

	// --- ACTIONS ---

	const updateNeaSettings = async (
		settings: { location: string; sc_no: string; consumer_id: string } | null,
	) => {
		if (!settings) {
			const b = bills.find((b) => b.type === "nea");
			if (b) await deleteBill(b.id);
			return;
		}
		const existing = bills.find((b) => b.type === "nea");
		if (existing) {
			await updateBill(existing.id, { credentials: settings as any });
		} else {
			await addBill({
				name: "NEA Bill",
				type: "nea",
				credentials: settings as any,
				status: "pending",
			});
		}
	};

	const updateWorldlinkSettings = async (
		settings: { username: string; password?: string } | null,
	) => {
		if (!settings) {
			const b = bills.find((b) => b.type === "worldlink");
			if (b) await deleteBill(b.id);
			return;
		}
		const existing = bills.find((b) => b.type === "worldlink");
		if (existing) {
			await updateBill(existing.id, { credentials: settings as any });
		} else {
			await addBill({
				name: "WorldLink Internet",
				type: "worldlink",
				credentials: settings as any,
				status: "pending",
			});
		}
	};

	const updateMeroShareSettings = async (
		settings: { clientId: number; username: string; password?: string } | null,
	) => {
		if (!settings) {
			if (activeMeroShareAccount) {
				await deleteMeroShareAccount(activeMeroShareAccount.id);
			}
			return;
		}
		if (activeMeroShareAccount) {
			await updateMeroShareAccount(activeMeroShareAccount.id, {
				dpId: settings.clientId,
				username: settings.username,
				password: settings.password,
			});
		} else {
			await addMeroShareAccount({
				accountName: "Primary Demat",
				dpId: settings.clientId,
				username: settings.username,
				password: settings.password || "",
			});
		}
	};

	const setCurrency = async (curr: string) => {
		setCurrencyState(curr);
		if (user?.id && user.id !== "user-default") {
			await syncMutation("updateSettings", { currency: curr });
		}
	};

	const setDateSystem = async (sys: "BS" | "AD") => {
		setDateSystemState(sys);
		localStorage.setItem("bachat_date_system", sys);
		if (user?.id && user.id !== "user-default") {
			await syncMutation("updateSettings", { dateSystem: sys });
		}
	};

	// SWR Hooks for data fetching
	const {
		data: syncData,
		error: syncError,
		isValidating: isSyncValidating,
	} = useSWR(session?.user ? "/api/v1/sync" : null, fetcher, {
		revalidateOnFocus: true,
	});

	const { data: profileData } = useSWR(
		session?.user ? "/api/v1/user/profile" : null,
		fetcher,
		{
			revalidateOnFocus: false,
		},
	);

	// Sync SWR data to local state
	useEffect(() => {
		if (profileData?.user) {
			setUser((prev) =>
				prev ?
					{
						...prev,
						full_name: profileData.user.name || prev.full_name,
						avatar_url: profileData.user.image,
						phone: profileData.user.phone,
					}
					: prev,
			);
		}
	}, [profileData]);

	useEffect(() => {
		if (syncData) {
			if (syncData.accounts)
				setAccounts(
					syncData.accounts.map((a: any) => ({
						id: a.id,
						name: a.name,
						type: a.type,
						balance: Number(a.balance),
						currency: a.currency,
						color: a.color,
						icon: a.icon,
						account_number: a.account_number,
						created_at: a.created_at,
						provider: a.provider,
						token: a.token,
						deviceId: a.deviceId,
						idx: a.idx,
						lastSyncedAt: a.lastSyncedAt,
						rawDetails: a.rawDetails,
					})),
				);
			if (syncData.transactions)
				setTransactions(
					deduplicateTransactions(
						syncData.transactions
							.filter((t: any) => t.status !== "declined")
							.map((t: any) => ({
							id: t.id,
							account_id: t.accountId,
							category_id: t.categoryId,
							type: t.type,
							amount: Number(t.amount),
							title: t.title,
							vendor_name: t.vendor_name,
							service_category: t.service_category,
							status: t.status,
							note: t.note,
							date: t.date,
							merchant_txn_id: t.merchant_txn_id,
							bill_id: t.bill_id,
							created_at: t.created_at,
							is_recurring: Boolean(t.is_recurring),
							recurring_period: t.recurring_period || undefined,
							receipt_url: t.receipt_url || undefined,
						})),
					),
				);
			if (syncData.categories) {
				const categoryMap = new Map<string, Category>();
				STATIC_CATEGORIES.forEach((c) => categoryMap.set(c.id, c));
				syncData.categories.forEach((c: any) => categoryMap.set(c.id, c));
				setCategories(Array.from(categoryMap.values()));
			} else {
				setCategories(STATIC_CATEGORIES);
			}
			if (syncData.budgets && syncData.budgets.length > 0)
				setBudgets(syncData.budgets);
			if (syncData.savingsGoals && syncData.savingsGoals.length > 0)
				setSavingsGoals(syncData.savingsGoals);
			if (syncData.bills) setBills(syncData.bills);
			if (syncData.notifications) setNotifications(syncData.notifications);
			if (syncData.settings) {
				setCurrencyState(syncData.settings.currency || "NPR");
				if (
					syncData.settings.dateSystem === "BS" ||
					syncData.settings.dateSystem === "AD"
				) {
					setDateSystemState(syncData.settings.dateSystem as "BS" | "AD");
				}
				if (
					typeof syncData.settings.isAmountHidden === "boolean" &&
					!hideAmountMutationPendingRef.current
				) {
					setIsAmountHidden(syncData.settings.isAmountHidden);
					writePersistedHideAmount(syncData.settings.isAmountHidden);
				}

				if (
					syncData.meroShareAccounts &&
					syncData.meroShareAccounts.length > 0
				) {
					setMeroShareAccounts(syncData.meroShareAccounts);
				}
			}
			setIsSupabaseConnected(true);
			setIsLoading(false);
		} else if (syncError) {
			console.warn("SWR Offline mode for Bachat state:", syncError);
			setIsLoading(false);
		}
	}, [syncData, syncError]);

	const syncMutation = async (action: string, payload: any) => {
		try {
			const response = await fetch("/api/v1/sync", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action, payload }),
			});
			if (!response.ok) {
				const error = await response.json().catch(() => ({}));
				throw new Error(error.error || `Unable to ${action}.`);
			}
			globalMutate("/api/v1/sync");
			globalMutate("/api/v1/analytics");
		} catch (err) {
			console.error(`Sync error [${action}]:`, err);
		}
	};

	const addTransaction = async (
		newTxData: Omit<Transaction, "id" | "created_at">,
		options?: { skipBalanceAdjustment?: boolean; dedupeFuzzy?: boolean },
	) => {
		const id = generateUniqueTxId();
		const catId = newTxData.category_id || (newTxData as any).categoryId || "cat-1";
		const accId = newTxData.account_id || (newTxData as any).accountId || accounts[0]?.id || "acc-main";
		const newTx: Transaction = {
			...newTxData,
			id,
			category_id: catId,
			categoryId: catId,
			account_id: accId,
			accountId: accId,
			status: newTxData.status || "paid",
			created_at: new Date().toISOString(),
		} as Transaction;

		setTransactions((prev) => deduplicateTransactions([newTx, ...prev]));

		if (!options?.skipBalanceAdjustment && newTx.status !== "pending") {
			const delta = isIncomeTransaction(newTx, categories)
				? newTx.amount
				: isExpenseTransaction(newTx, categories)
				? -newTx.amount
				: 0;
			const targetAcc = accounts.find((a) => a.id === accId);
			if (targetAcc && delta !== 0) {
				const newBal = targetAcc.balance + delta;
				setAccounts((prev) =>
					prev.map((acc) =>
						acc.id === accId ? { ...acc, balance: newBal } : acc,
					),
				);
				await syncMutation("upsertAccount", {
					...targetAcc,
					balance: newBal,
				});
			}
		}

		// Prepare payload matching Prisma schema
		await syncMutation("upsertTransaction", {
			id: newTx.id,
			title: newTx.title,
			amount: newTx.amount,
			type: newTx.type,
			categoryId: catId,
			category_id: catId,
			accountId: accId,
			account_id: accId,
			status: newTx.status,
			date: newTx.date,
			note: newTx.note || "",
			merchant_txn_id: newTx.merchant_txn_id,
			vendor_name: newTx.vendor_name,
			bill_id: newTx.bill_id,
			receipt_url: newTx.receipt_url,
			is_recurring: Boolean(newTx.is_recurring),
			recurring_period: newTx.recurring_period,
			auto_sync_dedupe: Boolean(options?.dedupeFuzzy),
		});

		if (newTx.bill_id && newTx.status === "paid") {
			const b = bills.find((x) => x.id === newTx.bill_id);
			if (b) {
				await updateBill(newTx.bill_id, {
					status: "paid",
					lastPaidDate: new Date(newTx.date).toISOString(),
					lastPaidAmount: newTx.amount,
					lastPaidTxnId: newTx.merchant_txn_id,
				});
			}
		}
	};

	const updateTransaction = async (
		id: string,
		updatedFields: Partial<Transaction>,
		options?: { skipBalanceAdjustment?: boolean },
	) => {
		let fullTx: Transaction | undefined;
		const oldTx = transactions.find((t) => t.id === id);

		const updatedCatId = updatedFields.category_id || (updatedFields as any).categoryId;
		const updatedAccId = updatedFields.account_id || (updatedFields as any).accountId;

		setTransactions((prev) =>
			prev.map((tx) => {
				if (tx.id === id) {
					const nextCatId = updatedCatId !== undefined ? updatedCatId : (tx.category_id || (tx as any).categoryId);
					const nextAccId = updatedAccId !== undefined ? updatedAccId : (tx.account_id || (tx as any).accountId);
					fullTx = {
						...tx,
						...updatedFields,
						category_id: nextCatId,
						categoryId: nextCatId,
						account_id: nextAccId,
						accountId: nextAccId,
					} as Transaction;
					return fullTx;
				}
				return tx;
			}),
		);
		if (!fullTx) {
			if (oldTx) {
				const nextCatId = updatedCatId !== undefined ? updatedCatId : (oldTx.category_id || (oldTx as any).categoryId);
				const nextAccId = updatedAccId !== undefined ? updatedAccId : (oldTx.account_id || (oldTx as any).accountId);
				fullTx = {
					...oldTx,
					...updatedFields,
					category_id: nextCatId,
					categoryId: nextCatId,
					account_id: nextAccId,
					accountId: nextAccId,
				} as Transaction;
			} else {
				fullTx = {
					id,
					...updatedFields,
					...(updatedCatId ? { category_id: updatedCatId, categoryId: updatedCatId } : {}),
					...(updatedAccId ? { account_id: updatedAccId, accountId: updatedAccId } : {}),
				} as any;
			}
		}

		// Balance reconciliation for accounts
		if (oldTx && fullTx && !options?.skipBalanceAdjustment) {
			const oldStatus = oldTx.status || "paid";
			const newStatus = fullTx.status || "paid";

			const oldContrib =
				oldStatus !== "pending"
					? isIncomeTransaction(oldTx, categories)
						? oldTx.amount
						: isExpenseTransaction(oldTx, categories)
						? -oldTx.amount
						: 0
					: 0;

			const newContrib =
				newStatus !== "pending"
					? isIncomeTransaction(fullTx, categories)
						? fullTx.amount
						: isExpenseTransaction(fullTx, categories)
						? -fullTx.amount
						: 0
					: 0;

			const oldAccId = oldTx.account_id || (oldTx as any).accountId;
			const newAccId = fullTx.account_id || (fullTx as any).accountId;

			if (oldAccId === newAccId) {
				const delta = newContrib - oldContrib;
				if (delta !== 0) {
					const targetAcc = accounts.find((a) => a.id === newAccId);
					if (targetAcc) {
						const newBal = targetAcc.balance + delta;
						setAccounts((prev) =>
							prev.map((acc) =>
								acc.id === newAccId ? { ...acc, balance: newBal } : acc,
							),
						);
						await syncMutation("upsertAccount", {
							...targetAcc,
							balance: newBal,
						});
					}
				}
			} else {
				// Changed account
				const oldAcc = accounts.find((a) => a.id === oldAccId);
				const newAcc = accounts.find((a) => a.id === newAccId);

				if (oldAcc && oldContrib !== 0) {
					const newOldBal = oldAcc.balance - oldContrib;
					setAccounts((prev) =>
						prev.map((acc) =>
							acc.id === oldAccId ? { ...acc, balance: newOldBal } : acc,
						),
					);
					await syncMutation("upsertAccount", {
						...oldAcc,
						balance: newOldBal,
					});
				}

				if (newAcc && newContrib !== 0) {
					const newNewBal = newAcc.balance + newContrib;
					setAccounts((prev) =>
						prev.map((acc) =>
							acc.id === newAccId ? { ...acc, balance: newNewBal } : acc,
						),
					);
					await syncMutation("upsertAccount", {
						...newAcc,
						balance: newNewBal,
					});
				}
			}
		}

		if (fullTx) {
			const finalCatId = fullTx.category_id || (fullTx as any).categoryId;
			const finalAccId = fullTx.account_id || (fullTx as any).accountId;
			await syncMutation("upsertTransaction", {
				id: fullTx.id,
				title: fullTx.title,
				amount: fullTx.amount,
				type: fullTx.type,
				categoryId: finalCatId,
				category_id: finalCatId,
				accountId: finalAccId,
				account_id: finalAccId,
				status: fullTx.status,
				date: fullTx.date,
				note: fullTx.note || "",
				merchant_txn_id: fullTx.merchant_txn_id,
				vendor_name: fullTx.vendor_name,
				bill_id: fullTx.bill_id,
				receipt_url: fullTx.receipt_url,
				is_recurring: Boolean(fullTx.is_recurring),
				recurring_period: fullTx.recurring_period,
			});

			if (fullTx.bill_id && fullTx.status === "paid") {
				const b = bills.find((x) => x.id === fullTx?.bill_id);
				if (b) {
					await updateBill(fullTx.bill_id, {
						status: "paid",
						lastPaidDate: new Date(fullTx.date).toISOString(),
						lastPaidAmount: fullTx.amount,
						lastPaidTxnId: fullTx.merchant_txn_id,
					});
				}
			}
		}
	};

	const deleteTransaction = async (
		id: string,
		revertBalance: boolean = true,
	) => {
		const txToDelete = transactions.find((t) => t.id === id);
		setTransactions((prev) => prev.filter((tx) => tx.id !== id));

		if (txToDelete && revertBalance) {
			const status = txToDelete.status || "paid";
			if (status !== "pending") {
				const delta =
					txToDelete.type === "income" ? -txToDelete.amount : txToDelete.amount;
				const targetAcc = accounts.find((a) => a.id === txToDelete.account_id);
				if (targetAcc) {
					const newBal = targetAcc.balance + delta;
					setAccounts((prev) =>
						prev.map((acc) =>
							acc.id === txToDelete.account_id ? { ...acc, balance: newBal } : acc,
						),
					);
					await syncMutation("upsertAccount", {
						...targetAcc,
						balance: newBal,
					});
				}
			}
		}
		await syncMutation("deleteTransaction", { id });
	};

	const addAccount = async (newAccData: Omit<Account, "id" | "created_at">) => {
		const newAcc: Account = {
			...newAccData,
			id: "acc-" + Date.now(),
			created_at: new Date().toISOString(),
		};
		setAccounts((prev) => [...prev, newAcc]);
		await syncMutation("upsertAccount", newAcc);
	};

	const updateAccount = async (id: string, updatedFields: Partial<Account>) => {
		const existing = accounts.find((acc) => acc.id === id);
		const fullUpdatedAcc: Account | undefined = existing
			? { ...existing, ...updatedFields }
			: undefined;
		setAccounts((prev) =>
			prev.map((acc) =>
				acc.id === id ? { ...acc, ...updatedFields } : acc,
			),
		);
		await syncMutation("upsertAccount", fullUpdatedAcc || { id, ...updatedFields });
	};

	const deleteAccount = async (id: string) => {
		setAccounts((prev) => prev.filter((acc) => acc.id !== id));
		await syncMutation("deleteAccount", { id });
	};

	const updateBudgetLimit = async (categoryId: string, limit: number) => {
		let payload: any;
		setBudgets((prev) => {
			const exists = prev.find(
				(b) => (b.category_id || (b as any).categoryId) === categoryId,
			);
			if (exists) {
				payload = {
					id: exists.id,
					categoryId,
					amount_limit: limit,
					period: "monthly",
				};
				return prev.map((b) =>
					(b.category_id || (b as any).categoryId) === categoryId ?
						{ ...b, amount_limit: limit, category_id: categoryId, categoryId }
						: b,
				);
			} else {
				const id = "b-" + Date.now();
				payload = { id, categoryId, amount_limit: limit, period: "monthly" };
				return [
					...prev,
					{
						id,
						category_id: categoryId,
						categoryId,
						amount_limit: limit,
						period: "monthly",
					},
				];
			}
		});
		if (payload) {
			await syncMutation("upsertBudget", payload);
		}
	};

	const upsertCategory = async (category: Category) => {
		setCategories((prev) => {
			const index = prev.findIndex((c) => c.id === category.id);
			if (index >= 0) {
				const next = [...prev];
				next[index] = { ...prev[index], ...category };
				return next;
			}
			return [...prev, category];
		});
		await syncMutation("upsertCategory", category);
	};

	const deleteCategory = async (id: string) => {
		setCategories((prev) => prev.filter((c) => c.id !== id));
		await syncMutation("deleteCategory", { id });
	};

	const addSavingsGoal = async (newGoalData: Omit<SavingsGoal, "id">) => {
		const newGoal: SavingsGoal = {
			...newGoalData,
			id: "sg-" + Date.now(),
		};
		setSavingsGoals((prev) => [...prev, newGoal]);
		await syncMutation("upsertSavingsGoal", newGoal);
	};

	const updateSavingsGoal = async (id: string, depositAmount: number) => {
		const existing = savingsGoals.find((goal) => goal.id === id);
		const fullUpdated: SavingsGoal | undefined = existing
			? {
					...existing,
					current_amount: Math.min(
						existing.target_amount,
						existing.current_amount + depositAmount,
					),
				}
			: undefined;
		setSavingsGoals((prev) =>
			prev.map((goal) => {
				if (goal.id === id) {
					const newAmount = Math.min(
						goal.target_amount,
						goal.current_amount + depositAmount,
					);
					return { ...goal, current_amount: newAmount };
				}
				return goal;
			}),
		);
		if (fullUpdated) {
			await syncMutation("upsertSavingsGoal", fullUpdated);
		}
	};

	const editSavingsGoal = async (id: string, updates: Partial<SavingsGoal>) => {
		const existing = savingsGoals.find((goal) => goal.id === id);
		const fullUpdated: SavingsGoal | undefined = existing
			? { ...existing, ...updates }
			: undefined;
		setSavingsGoals((prev) =>
			prev.map((goal) =>
				goal.id === id ? { ...goal, ...updates } : goal,
			),
		);
		if (fullUpdated) {
			await syncMutation("upsertSavingsGoal", fullUpdated);
		}
	};

	const deleteSavingsGoal = async (id: string) => {
		setSavingsGoals((prev) => prev.filter((goal) => goal.id !== id));
		await syncMutation("deleteSavingsGoal", { id });
	};

	const addLoan = async (
		loanData: Omit<LoanRecord, "id" | "created_at">,
		options?: { recordTransaction?: boolean; updateAccountBalance?: boolean },
	) => {
		const recordTransaction = options?.recordTransaction ?? true;
		const updateAccountBalance = options?.updateAccountBalance ?? true;

		const newLoan: LoanRecord = {
			...loanData,
			id:
				"loan-" + Date.now() + "-" + Math.random().toString(36).substring(2, 7),
			balance: loanData.amount,
			is_settled: false,
			created_at: new Date().toISOString(),
		};
		setLoans((prev) => [newLoan, ...prev]);
		await syncMutation("upsertLoan", newLoan);

		// Record transaction in ledger if requested
		if (newLoan.account_id && recordTransaction) {
			const generalCat =
				categories.find(
					(c) =>
						c.name.toLowerCase().includes("transfer") ||
						c.name.toLowerCase().includes("general"),
				) || categories[0];
			await addTransaction(
				{
					account_id: newLoan.account_id,
					category_id: generalCat?.id || "cat-1",
					type: newLoan.direction === "lent" ? "expense" : "income",
					amount: newLoan.amount,
					title:
						newLoan.direction === "lent" ?
							`Loan Lent: ${newLoan.person_name}`
							: `Loan Borrowed: ${newLoan.person_name}`,
					vendor_name: newLoan.person_name,
					note:
						newLoan.description ||
						(newLoan.direction === "lent" ?
							`Money lent to ${newLoan.person_name}`
							: `Money borrowed from ${newLoan.person_name}`),
					status: "paid",
					date: new Date().toISOString().split("T")[0],
					receipt_url: newLoan.document_url,
				},
				{ skipBalanceAdjustment: !updateAccountBalance },
			);
		} else if (newLoan.account_id && updateAccountBalance) {
			const targetAcc = accounts.find((a) => a.id === newLoan.account_id);
			if (targetAcc) {
				const delta =
					newLoan.direction === "lent" ? -newLoan.amount : newLoan.amount;
				const newBal = targetAcc.balance + delta;
				setAccounts((prev) =>
					prev.map((acc) =>
						acc.id === newLoan.account_id ? { ...acc, balance: newBal } : acc,
					),
				);
				await syncMutation("upsertAccount", { ...targetAcc, balance: newBal });
			}
		}
	};

	const updateLoan = async (id: string, updates: Partial<LoanRecord>) => {
		setLoans((prev) =>
			prev.map((l) => (l.id === id ? { ...l, ...updates } : l)),
		);
		const loan = loans.find((l) => l.id === id);
		if (loan) {
			await syncMutation("upsertLoan", { ...loan, ...updates });
		}
	};

	const deleteLoan = async (id: string, revertBalance: boolean = true) => {
		const target = loans.find((l) => l.id === id);
		setLoans((prev) => prev.filter((l) => l.id !== id));
		await syncMutation("deleteLoan", { id });

		if (target && target.account_id && revertBalance) {
			// If was lent (expense), revert by adding back. If borrowed (income), revert by subtracting.
			const targetAcc = accounts.find((a) => a.id === target.account_id);
			if (targetAcc) {
				const delta =
					target.direction === "lent" ? target.amount : -target.amount;
				const newBal = targetAcc.balance + delta;
				setAccounts((prev) =>
					prev.map((acc) =>
						acc.id === target.account_id ? { ...acc, balance: newBal } : acc,
					),
				);
				await syncMutation("upsertAccount", { ...targetAcc, balance: newBal });
			}
		}
	};

	const settleLoan = async (
		id: string,
		partialAmount?: number,
		accountId?: string,
		options?: { recordTransaction?: boolean; updateAccountBalance?: boolean },
	) => {
		const recordTransaction = options?.recordTransaction ?? true;
		const updateAccountBalance = options?.updateAccountBalance ?? true;

		const loan = loans.find((l) => l.id === id);
		if (!loan) return;
		const payAmount = partialAmount ?? loan.balance;
		const newBalance = Math.max(0, loan.balance - payAmount);
		const isFullySettled = newBalance <= 0;
		const now = new Date().toISOString().split("T")[0];
		const updates: Partial<LoanRecord> = {
			balance: newBalance,
			is_settled: isFullySettled,
			settled_date: isFullySettled ? now : loan.settled_date,
		};
		setLoans((prev) =>
			prev.map((l) => (l.id === id ? { ...l, ...updates } : l)),
		);
		await syncMutation("upsertLoan", { ...loan, ...updates });

		const targetAccountId = accountId || loan.account_id;
		if (targetAccountId && payAmount > 0) {
			// Record transaction if requested
			if (recordTransaction) {
				const generalCat =
					categories.find(
						(c) =>
							c.name.toLowerCase().includes("transfer") ||
							c.name.toLowerCase().includes("general"),
					) || categories[0];
				await addTransaction(
					{
						account_id: targetAccountId,
						category_id: generalCat?.id || "cat-1",
						type: loan.direction === "lent" ? "income" : "expense",
						amount: payAmount,
						title:
							loan.direction === "lent" ?
								`Loan Repaid by ${loan.person_name}`
								: `Loan Repayment to ${loan.person_name}`,
						vendor_name: loan.person_name,
						note: `Settlement repayment for ${loan.person_name}`,
						status: "paid",
						date: now,
					},
					{ skipBalanceAdjustment: !updateAccountBalance },
				);
			} else if (updateAccountBalance) {
				const targetAcc = accounts.find((a) => a.id === targetAccountId);
				if (targetAcc) {
					const delta = loan.direction === "lent" ? payAmount : -payAmount;
					const newBal = targetAcc.balance + delta;
					setAccounts((prev) =>
						prev.map((acc) =>
							acc.id === targetAccountId ? { ...acc, balance: newBal } : acc,
						),
					);
					await syncMutation("upsertAccount", { ...targetAcc, balance: newBal });
				}
			}
		}
	};

	const transferFunds = async (
		fromAccountId: string,
		toAccountId: string,
		amount: number,
		note?: string,
	) => {
		const fromAcc = accounts.find((a) => a.id === fromAccountId);
		const toAcc = accounts.find((a) => a.id === toAccountId);

		if (!fromAcc || !toAcc || amount <= 0) return;

		setAccounts((prev) =>
			prev.map((acc) => {
				if (acc.id === fromAccountId)
					return { ...acc, balance: acc.balance - amount };
				if (acc.id === toAccountId)
					return { ...acc, balance: acc.balance + amount };
				return acc;
			}),
		);

		syncMutation("upsertAccount", {
			id: fromAccountId,
			balance: fromAcc.balance - amount,
		});
		syncMutation("upsertAccount", {
			id: toAccountId,
			balance: toAcc.balance + amount,
		});

		const now = Date.now();
		const date = new Date().toISOString().split("T")[0];
		const transferNote = note || "Account Transfer";

		const debitTx: Transaction = {
			id: "tx-tr-" + now,
			account_id: fromAccountId,
			category_id: "cat-self-transfer-expense",
			type: "expense",
			amount,
			title: `Transfer to ${toAcc.name}`,
			vendor_name: toAcc.name,
			service_category: "Account Transfer",
			status: "paid",
			note: transferNote,
			date,
			created_at: new Date().toISOString(),
		};

		const creditTx: Transaction = {
			id: "tx-tr-" + (now + 1),
			account_id: toAccountId,
			category_id: "cat-self-transfer-income",
			type: "income",
			amount,
			title: `Transfer from ${fromAcc.name}`,
			vendor_name: fromAcc.name,
			service_category: "Account Transfer",
			status: "paid",
			note: transferNote,
			date,
			created_at: new Date().toISOString(),
		};

		setTransactions((prev) => [debitTx, creditTx, ...prev]);

		await syncMutation("upsertTransaction", {
			id: debitTx.id,
			title: debitTx.title,
			amount,
			type: "expense",
			categoryId: "cat-self-transfer-expense",
			accountId: fromAccountId,
			vendor_name: toAcc.name,
			status: "paid",
			date,
			note: transferNote,
		});

		await syncMutation("upsertTransaction", {
			id: creditTx.id,
			title: creditTx.title,
			amount,
			type: "income",
			categoryId: "cat-self-transfer-income",
			accountId: toAccountId,
			vendor_name: fromAcc.name,
			status: "paid",
			date,
			note: transferNote,
		});
	};

	const addBill = async (billData: any) => {
		const newBill = {
			...billData,
			id: "bill-" + Date.now(),
			created_at: new Date().toISOString(),
			lastSyncedAt: new Date().toISOString(),
		};
		setBills((prev) => [newBill, ...prev]);
		await syncMutation("upsertBill", newBill);
	};

	const updateBill = async (id: string, updates: any) => {
		let fullUpdated: any;
		setBills((prev) => {
			const found = prev.some((b) => b.id === id);
			if (found) {
				return prev.map((b) => {
					if (b.id === id) {
						fullUpdated = { ...b, ...updates };
						return fullUpdated;
					}
					return b;
				});
			} else {
				fullUpdated = { id, ...updates };
				return [fullUpdated, ...prev];
			}
		});
		if (!fullUpdated) {
			const b = bills.find((b) => b.id === id);
			if (b) fullUpdated = { ...b, ...updates };
			else fullUpdated = { id, ...updates };
		}
		if (fullUpdated) await syncMutation("upsertBill", fullUpdated);
	};

	const deleteBill = async (id: string) => {
		setBills((prev) => prev.filter((b) => b.id !== id));
		await syncMutation("deleteBill", { id });
	};

	const resetToDemoData = () => {
		setAccounts([]);
		setCategories(STATIC_CATEGORIES);
		setTransactions([]);
		setBudgets(STATIC_BUDGETS);
		setSavingsGoals(STATIC_SAVINGS_GOALS);
		setBills([]);
		setLoans([]);
		localStorage.removeItem(LOCAL_STORAGE_KEY);
	};

	// ── Notification & Push Methods ──

	useEffect(() => {
		if (
			typeof window !== "undefined" &&
			"serviceWorker" in navigator &&
			"PushManager" in window
		) {
			navigator.serviceWorker.ready
				.then((reg) => {
					reg.pushManager
						.getSubscription()
						.then((sub) => {
							setPushSubscriptionActive(!!sub);
						})
						.catch(() => {});
				})
				.catch(() => {});
		}
	}, []);

	const confirmRecurring = async (
		transactionId: string,
		notificationId?: string,
	) => {
		try {
			setTransactions((prev) =>
				prev.map((t) => (t.id === transactionId ? { ...t, status: "paid" } : t)),
			);
			if (notificationId) {
				setNotifications((prev) =>
					prev.map((n) =>
						n.id === notificationId ? { ...n, status: "read" } : n,
					),
				);
			} else {
				setNotifications((prev) =>
					prev.map((n) =>
						(n.data as any)?.transactionId === transactionId ?
							{ ...n, status: "read" }
						:	n,
					),
				);
			}

			const res = await fetch("/api/v1/notifications/actions", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "confirm",
					transactionId,
					notificationId,
				}),
			});
			if (!res.ok) throw new Error("Failed to confirm recurring payment");
			globalMutate("/api/v1/sync");
			globalMutate("/api/v1/analytics");
		} catch (err) {
			console.error("confirmRecurring error:", err);
			refreshData();
			throw err;
		}
	};

	const declineRecurring = async (
		transactionId: string,
		notificationId?: string,
	) => {
		try {
			setTransactions((prev) =>
				prev.filter((t) => t.id !== transactionId),
			);
			if (notificationId) {
				setNotifications((prev) =>
					prev.map((n) =>
						n.id === notificationId ? { ...n, status: "read" } : n,
					),
				);
			} else {
				setNotifications((prev) =>
					prev.map((n) =>
						(n.data as any)?.transactionId === transactionId ?
							{ ...n, status: "read" }
						:	n,
					),
				);
			}

			const res = await fetch("/api/v1/notifications/actions", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "decline",
					transactionId,
					notificationId,
				}),
			});
			if (!res.ok) throw new Error("Failed to decline recurring payment");
			globalMutate("/api/v1/sync");
			globalMutate("/api/v1/analytics");
		} catch (err) {
			console.error("declineRecurring error:", err);
			refreshData();
			throw err;
		}
	};

	const markNotificationRead = async (id: string) => {
		setNotifications((prev) =>
			prev.map((n) => (n.id === id ? { ...n, status: "read" } : n)),
		);
		await fetch("/api/v1/notifications", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ action: "markRead", id }),
		}).catch(() => {});
		globalMutate("/api/v1/sync");
	};

	const markAllNotificationsRead = async () => {
		setNotifications((prev) => prev.map((n) => ({ ...n, status: "read" })));
		await fetch("/api/v1/notifications", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ action: "markAllRead" }),
		}).catch(() => {});
		globalMutate("/api/v1/sync");
	};

	const deleteNotification = async (id: string) => {
		setNotifications((prev) => prev.filter((n) => n.id !== id));
		await fetch("/api/v1/notifications", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ action: "delete", id }),
		}).catch(() => {});
		globalMutate("/api/v1/sync");
	};

	const clearAllNotifications = async () => {
		setNotifications([]);
		await fetch("/api/v1/notifications", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ action: "clearAll" }),
		}).catch(() => {});
		globalMutate("/api/v1/sync");
	};

	const checkNotifications = async () => {
		try {
			const res = await fetch("/api/v1/notifications?check=1");
			if (res.ok) {
				const data = await res.json();
				if (Array.isArray(data.notifications)) {
					setNotifications(data.notifications);
				}
			}
		} catch (err) {
			console.error("checkNotifications error:", err);
		}
	};

	const enableWebPushNotifications = async (): Promise<boolean> => {
		try {
			if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
				throw new Error("Push notifications are not supported in this browser.");
			}
			const perm = await Notification.requestPermission();
			if (perm !== "granted") {
				throw new Error("Notification permission was not granted.");
			}

			await navigator.serviceWorker.register("/sw.js");
			const reg = await navigator.serviceWorker.ready;

			const vapidRes = await fetch("/api/v1/notifications/vapid-key");
			const { publicKey } = await vapidRes.json();
			if (!publicKey) throw new Error("Could not retrieve VAPID key");

			const padding = "=".repeat((4 - (publicKey.length % 4)) % 4);
			const base64 = (publicKey + padding)
				.replace(/\-/g, "+")
				.replace(/_/g, "/");
			const rawData = window.atob(base64);
			const outputArray = new Uint8Array(rawData.length);
			for (let i = 0; i < rawData.length; ++i) {
				outputArray[i] = rawData.charCodeAt(i);
			}

			// Check for an existing subscription
			let sub = await reg.pushManager.getSubscription();
			if (sub) {
				let isSameKey = false;
				if (sub.options?.applicationServerKey) {
					const existingKey = new Uint8Array(sub.options.applicationServerKey);
					if (existingKey.length === outputArray.length) {
						isSameKey = existingKey.every((byte, idx) => byte === outputArray[idx]);
					}
				}
				if (!isSameKey) {
					try {
						await sub.unsubscribe();
						sub = null;
					} catch (unsubErr) {
						console.warn("Could not unsubscribe stale push subscription:", unsubErr);
					}
				}
			}

			if (!sub) {
				try {
					sub = await reg.pushManager.subscribe({
						userVisibleOnly: true,
						applicationServerKey: outputArray,
					});
				} catch (subscribeErr: any) {
					console.warn(
						"[Notifications] Background push service unavailable in this environment:",
						subscribeErr?.message || subscribeErr
					);
					// Background push failed (e.g. Brave blocking Google FCM or network offline),
					// but local in-app and browser notifications are still enabled!
					setPushSubscriptionActive(true);
					return true;
				}
			}

			if (sub) {
				const subJson = sub.toJSON();
				await fetch("/api/v1/notifications/subscribe", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						endpoint: sub.endpoint,
						type: "web",
						p256dh: subJson.keys?.p256dh,
						auth: subJson.keys?.auth,
						userAgent: navigator.userAgent,
					}),
				}).catch((err) => {
					console.warn("Could not save push subscription to backend:", err);
				});
			}

			setPushSubscriptionActive(true);
			return true;
		} catch (err: any) {
			console.error("enableWebPushNotifications error:", err);
			throw err;
		}
	};

	const testPushNotification = async (): Promise<boolean> => {
		const res = await fetch("/api/v1/notifications/test-push", {
			method: "POST",
		});
		if (!res.ok) {
			const err = await res.json().catch(() => ({}));
			throw new Error(err.error || "Failed to trigger test notification");
		}

		// Refresh in-app notifications immediately so the new item appears
		await checkNotifications();

		// Show local browser notification if permitted
		if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
			try {
				if ("serviceWorker" in navigator) {
					const reg = await navigator.serviceWorker.ready;
					reg.showNotification("Bachat Test Notification", {
						body: "Notifications are working! You will receive timely alerts for unpaid bills and recurring items.",
						icon: "/favicon.ico",
						badge: "/favicon.ico",
					});
				} else {
					new Notification("Bachat Test Notification", {
						body: "Notifications are working! You will receive timely alerts for unpaid bills and recurring items.",
						icon: "/favicon.ico",
					});
				}
			} catch (e) {
				console.debug("Could not trigger local browser notification:", e);
			}
		}

		return true;
	};

	const signOutUser = async () => {
		await safeSignOut("/login");
	};

	return (
		<BudgetContext.Provider
			value={{
				accounts,
				categories,
				transactions,
				budgets,
				savingsGoals,
				currency,
				setCurrency,
				dateSystem,

				setDateSystem,
				selectedYear,
				selectedMonth,
				selectedMonthLabel,
				isCurrentMonthSelected,
				availableYears,
				availableMonths,
				earliestRecordedPeriod,
				canGoPreviousMonth,
				canGoNextMonth,
				setSelectedMonth,
				setSelectedYear: handleSetSelectedYear,
				setSelectedPeriod,
				goToPreviousMonth,
				goToNextMonth,
				resetToCurrentMonth,
				isSupabaseConnected,
				isLoading,
				user,
				updateUserProfile,
				isAmountHidden,
				toggleAmountHidden,
				neaSettings,
				summary,
				categoryExpenses,
				monthlyTrends,
				bills,
				addBill,
				updateBill,
				deleteBill,
				addTransaction,
				updateTransaction,
				deleteTransaction,
				addAccount,
				updateAccount,
				deleteAccount,
				updateBudgetLimit,
				upsertCategory,
				deleteCategory,
				addSavingsGoal,
				updateSavingsGoal,
				editSavingsGoal,
				deleteSavingsGoal,
				transferFunds,
				resetToDemoData,
				refreshData,
				signOutUser,
				updateNeaSettings,
				worldlinkSettings,
				updateWorldlinkSettings,
				neaDataList,
				loadingNea,
				neaError,
				fetchNeaData,
				worldlinkDataList,
				loadingWorldlink,
				worldlinkError,
				fetchWorldlinkData,
				meroShareAccounts,
				activeMeroShareAccountId,
				setActiveMeroShareAccountId,
				addMeroShareAccount,
				updateMeroShareAccount,
				deleteMeroShareAccount,
				meroShareSettings,
				updateMeroShareSettings,
				meroShareData,
				loadingMeroShare,
				meroShareError,
				fetchMeroShareData,
				loans,
				addLoan,
				updateLoan,
				deleteLoan,
				settleLoan,

				// Notifications & Push
				notifications,
				unreadNotificationsCount,
				confirmRecurring,
				declineRecurring,
				markNotificationRead,
				markAllNotificationsRead,
				deleteNotification,
				clearAllNotifications,
				checkNotifications,
				pushSubscriptionActive,
				enableWebPushNotifications,
				testPushNotification,
			}}>
			{children}
		</BudgetContext.Provider>
	);
};

export const useBudget = () => {
	const context = useContext(BudgetContext);
	if (!context) {
		throw new Error("useBudget must be used within a BudgetProvider");
	}
	return context;
};
