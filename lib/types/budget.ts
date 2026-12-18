export type TransactionType = "expense" | "income" | "transfer";

export type PaymentStatus = "paid" | "pending" | "overdue" | "declined";

export type AccountType =
	| "bank"
	| "cash"
	| "digital_wallet"
	| "savings"
	| "credit_card";

export interface Account {
	id: string;
	user_id?: string;
	name: string;
	type: AccountType;
	balance: number;
	currency: string;
	color: string;
	icon: string;
	account_number?: string;
	created_at?: string;
	provider?: string;
	token?: string;
	deviceId?: string;
	idx?: string;
	lastSyncedAt?: string | Date;
	rawDetails?: string;
}

export interface Category {
	id: string;
	user_id?: string;
	name: string;
	type: "expense" | "income";
	icon: string;
	color: string;
	budget_limit?: number;
	is_default?: boolean;
}

export interface Transaction {
	id: string;
	user_id?: string;
	account_id: string;
	category_id: string;
	type: TransactionType;
	amount: number;
	title: string;
	vendor_name?: string;
	service_category?: string;
	status: PaymentStatus;
	note?: string;
	date: string; // ISO YYYY-MM-DD
	is_recurring?: boolean;
	recurring_period?: "daily" | "weekly" | "monthly" | "yearly";
	created_at?: string;
	merchant_txn_id?: string;
	receipt_url?: string;
	bill_id?: string;
	// Joined fields for UI
	account_name?: string;
	category_name?: string;
	category_icon?: string;
}

export interface Budget {
	id: string;
	user_id?: string;
	category_id: string;
	amount_limit: number;
	period: "monthly" | "weekly" | "yearly";
	spent_amount?: number;
}

export interface SavingsGoal {
	id: string;
	user_id?: string;
	name: string;
	target_amount: number;
	current_amount: number;
	deadline: string;
	color: string;
	icon: string;
	category?: string;
}

export interface FinancialSummary {
	totalBalance: number;
	monthlyIncome: number;
	monthlyExpenses: number;
	totalExpensesVolume: number; // e.g. Rs. 8,12,230
	netSavings: number;
	savingsRate: number;
	paidBillsCount: number;
	pendingBillsCount: number;
	upcomingPaymentsAmount: number;
	newVendorsCount: number;
	previousMonthIncome?: number;
	previousMonthExpenses?: number;
	previousMonthNetSavings?: number;
	incomeChangePercentage?: number;
	expenseChangePercentage?: number;
	selectedMonthLabel?: string;
}

export interface MonthlyTrend {
	month: string;
	income: number;
	expense: number;
	savings: number;
}

export interface CategoryExpenseSummary {
	categoryId: string;
	categoryName: string;
	color: string;
	icon: string;
	amount: number;
	percentage: number;
	changePercentage: number;
	budgetLimit?: number;
}

export interface UserProfile {
	id: string;
	email: string;
	full_name: string;
	avatar_url?: string;
	phone?: string;
	role?: string;
	currency: string;
	dateSystem?: "BS" | "AD";
}

export interface Bill {
	id: string;
	userId?: string;
	name: string;
	customerName?: string;
	type: "nea" | "worldlink" | "custom";
	provider?: string;
	logo?: string;
	credentials?: any;
	amount?: number;
	dueDate?: string;
	status: "pending" | "paid";
	lastSyncedAt?: string;
	lastPaidDate?: string;
	lastPaidAmount?: number;
	lastPaidPeriod?: string;
	lastPaidTxnId?: string;
	created_at?: string;
	updated_at?: string;
}

/** Direction from the user's perspective */
export type LoanDirection = "lent" | "borrowed";

export interface LoanRecord {
	id: string;
	/** 'lent' = I gave money to someone; 'borrowed' = I took money from someone */
	direction: LoanDirection;
	person_name: string;
	amount: number;
	/** Remaining balance still outstanding */
	balance: number;
	description?: string;
	due_date?: string;
	/** Account the money came from / went to when created */
	account_id?: string;
	/** Settled fully */
	is_settled: boolean;
	settled_date?: string;
	created_at: string;
	currency?: string;
	document_url?: string;
}

export interface MeroShareHolding {
	script: string;
	scriptDesc?: string;
	currentBalance: number;
	lastTransactionPrice?: number;
	previousClosingPrice?: number;
	valueAsOfLastTransactionPrice?: number;
	valueAsOfPreviousClosingPrice?: number;
}

export interface MeroShareAccount {
	id: string;
	userId?: string;
	accountName: string;
	dpId: number;
	dpName?: string;
	username: string;
	password?: string;
	crn?: string;
	pin?: string;
	demat?: string;
	clientCode?: string;
	cachedPortfolio?: {
		totalValueAsOfLastTransactionPrice?: number;
		totalValueAsOfPreviousClosingPrice?: number;
		meroShareMyPortfolio?: MeroShareHolding[];
		[key: string]: any;
	} | null;
	totalValue?: number;
	lastSyncedAt?: string | Date;
	created_at?: string;
	updated_at?: string;
}

export interface SplitserMember {
	id: string;
	nickname: string;
	full_name?: string | null;
	email?: string | null;
	user_id?: string | null;
	initials?: string;
	avatar_url?: string | null;
	balance?: number;
	expense_total?: number;
	cost_total?: number;
	payments_paid?: number;
	payments_received?: number;
}

export interface SplitserSettleCommitment {
	id: string;
	state: "unpaid" | "paid" | string;
	amount: number;
	currency: string;
	payer: {
		nickname: string;
		user_id?: string;
		member_id?: string;
		initials?: string;
	};
	beneficiary: {
		nickname: string;
		user_id?: string;
		member_id?: string;
		initials?: string;
	};
	date?: string;
}

export interface SplitserExpenseItem {
	id: string;
	name: string;
	amount: number;
	currency: string;
	payed_by_nickname: string;
	payed_by_id: string;
	payed_on: string;
	category_name?: string;
	icon?: string;
	settled: boolean;
	shares?: {
		member_nickname: string;
		amount: number;
	}[];
}

export interface SplitserList {
	id: string;
	name: string;
	currency: string;
	image_url?: string | null;
	modified_at?: number;
	members_count?: number;
	current_member_id?: string | null;
	current_member_name?: string | null;
	my_balance?: number;
	total_expenses?: number;
	members?: SplitserMember[];
	settles?: SplitserSettleCommitment[];
	expenses?: SplitserExpenseItem[];
}

export interface SplitserAccount {
	id: string;
	userId?: string;
	email: string;
	password?: string;
	sessionCookies?: string;
	splitserUserId?: string;
	fullName?: string;
	avatarUrl?: string;
	cachedData?: {
		lists?: SplitserList[];
		totalNetBalance?: number;
		[key: string]: any;
	} | null;
	totalBalance?: number;
	lastSyncedAt?: string | Date;
	created_at?: string;
	updated_at?: string;
}

export type NotificationType =
	| "BILL_UNPAID"
	| "BILL_OVERDUE"
	| "RECURRING_DUE"
	| "BUDGET_EXCEEDED"
	| "SYSTEM";

export interface AppNotification {
	id: string;
	userId?: string;
	title: string;
	message: string;
	type: NotificationType | string;
	status: "unread" | "read" | "archived";
	actionType?: "confirm_recurring" | "view_bill" | "none" | string | null;
	actionUrl?: string | null;
	data?: {
		billId?: string;
		transactionId?: string;
		amount?: number;
		dueDate?: string;
		recurringPeriod?: string;
		title?: string;
		[key: string]: any;
	} | null;
	created_at: string;
	read_at?: string | null;
}
