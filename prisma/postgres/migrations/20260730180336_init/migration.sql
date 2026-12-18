-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "emailVerified" TIMESTAMP(3),
    "image" TEXT,
    "phone" TEXT,
    "password" TEXT,
    "role" TEXT NOT NULL DEFAULT 'USER',
    "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false,
    "twoFactorSecret" TEXT,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,
    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "VerificationToken" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);
-- CreateTable
CREATE TABLE "FinancialAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "balance" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'NPR',
    "color" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "account_number" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "provider" TEXT,
    "token" TEXT,
    "deviceId" TEXT,
    "idx" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "rawDetails" TEXT,
    CONSTRAINT "FinancialAccount_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "title" TEXT NOT NULL,
    "vendor_name" TEXT,
    "service_category" TEXT,
    "status" TEXT NOT NULL,
    "note" TEXT,
    "date" TEXT NOT NULL,
    "is_recurring" BOOLEAN NOT NULL DEFAULT false,
    "recurring_period" TEXT,
    "merchant_txn_id" TEXT,
    "receipt_url" TEXT,
    "bill_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "Budget" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "amount_limit" DOUBLE PRECISION NOT NULL,
    "period" TEXT NOT NULL,
    CONSTRAINT "Budget_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "SavingsGoal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "target_amount" DOUBLE PRECISION NOT NULL,
    "current_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deadline" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "category" TEXT,
    CONSTRAINT "SavingsGoal_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "UserSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'NPR',
    "dateSystem" TEXT NOT NULL DEFAULT 'BS',
    CONSTRAINT "UserSettings_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "Bill" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "customerName" TEXT,
    "type" TEXT NOT NULL,
    "provider" TEXT,
    "credentials" JSONB,
    "amount" DOUBLE PRECISION,
    "dueDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'pending',
    "lastSyncedAt" TIMESTAMP(3),
    "lastPaidDate" TIMESTAMP(3),
    "lastPaidAmount" DOUBLE PRECISION,
    "lastPaidPeriod" TEXT,
    "lastPaidTxnId" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Bill_pkey" PRIMARY KEY ("id")
);
-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
-- CreateIndex
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");
-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");
-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");
-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");
-- CreateIndex
CREATE UNIQUE INDEX "Transaction_merchant_txn_id_key" ON "Transaction"("merchant_txn_id");
-- CreateIndex
CREATE UNIQUE INDEX "UserSettings_userId_key" ON "UserSettings"("userId");
-- AddForeignKey
ALTER TABLE "Account"
ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "Session"
ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "FinancialAccount"
ADD CONSTRAINT "FinancialAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "Transaction"
ADD CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "Transaction"
ADD CONSTRAINT "Transaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinancialAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "Transaction"
ADD CONSTRAINT "Transaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "Budget"
ADD CONSTRAINT "Budget_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SavingsGoal"
ADD CONSTRAINT "SavingsGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "UserSettings"
ADD CONSTRAINT "UserSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "Bill"
ADD CONSTRAINT "Bill_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- CreateTable
CREATE TABLE "Loan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "person_name" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "balance" DOUBLE PRECISION NOT NULL,
    "description" TEXT,
    "due_date" TEXT,
    "settled_date" TEXT,
    "account_id" TEXT,
    "document_url" TEXT,
    "is_settled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Loan_pkey" PRIMARY KEY ("id")
);
-- AddForeignKey
ALTER TABLE "Loan"
ADD CONSTRAINT "Loan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- CreateTable
CREATE TABLE "MeroShareAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accountName" TEXT NOT NULL DEFAULT 'My MeroShare',
    "dpId" INTEGER NOT NULL,
    "dpName" TEXT,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "crn" TEXT,
    "pin" TEXT,
    "demat" TEXT,
    "clientCode" TEXT,
    "cachedPortfolio" JSONB,
    "totalValue" DOUBLE PRECISION,
    "lastSyncedAt" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MeroShareAccount_pkey" PRIMARY KEY ("id")
);
-- AddForeignKey
ALTER TABLE "MeroShareAccount"
ADD CONSTRAINT "MeroShareAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Seed Global Site-wide Categories
INSERT INTO "Category" (
        "id",
        "name",
        "type",
        "icon",
        "color",
        "is_default"
    )
VALUES (
        'cat-general',
        'General',
        'expense',
        'Tag',
        '#10b981',
        true
    ),
    (
        'cat-1',
        'Food',
        'expense',
        'Utensils',
        '#f43f5e',
        true
    ),
    (
        'cat-2',
        'Housing',
        'expense',
        'Home',
        '#6366f1',
        true
    ),
    (
        'cat-3',
        'Transport',
        'expense',
        'Car',
        '#0ea5e9',
        true
    ),
    (
        'cat-4',
        'Shopping',
        'expense',
        'ShoppingBag',
        '#ec4899',
        true
    ),
    (
        'cat-5',
        'Bills',
        'expense',
        'Zap',
        '#eab308',
        true
    ),
    (
        'cat-6',
        'Events',
        'expense',
        'Gift',
        '#a855f7',
        true
    ),
    (
        'cat-10',
        'Movies',
        'expense',
        'Film',
        '#f97316',
        true
    ),
    (
        'cat-11',
        'Groceries',
        'expense',
        'ShoppingCart',
        '#84cc16',
        true
    ),
    (
        'cat-12',
        'Travel',
        'expense',
        'Plane',
        '#14b8a6',
        true
    ),
    (
        'cat-13',
        'Health',
        'expense',
        'HeartPulse',
        '#ef4444',
        true
    ),
    (
        'cat-14',
        'Education',
        'expense',
        'GraduationCap',
        '#8b5cf6',
        true
    ),
    (
        'cat-15',
        'Subscriptions',
        'expense',
        'Tv',
        '#3b82f6',
        true
    ),
    (
        'cat-19',
        'Transfer',
        'expense',
        'arrow-right-left',
        '#6366f1',
        true
    ),
    (
        'cat-16',
        'Other Expenses',
        'expense',
        'MoreHorizontal',
        '#64748b',
        true
    ),
    (
        'cat-7',
        'Salary',
        'income',
        'Briefcase',
        '#10b981',
        true
    ),
    (
        'cat-8',
        'Freelance',
        'income',
        'Laptop',
        '#3b82f6',
        true
    ),
    (
        'cat-9',
        'Investments',
        'income',
        'TrendingUp',
        '#06b6d4',
        true
    ),
    (
        'cat-17',
        'Gifts',
        'income',
        'Gift',
        '#f59e0b',
        true
    ),
    (
        'cat-18',
        'Other Income',
        'income',
        'PlusCircle',
        '#10b981',
        true
    ) ON CONFLICT ("id") DO NOTHING;
-- CreateTable
CREATE TABLE "SplitserAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT,
    "sessionCookies" TEXT,
    "splitserUserId" TEXT,
    "fullName" TEXT,
    "avatarUrl" TEXT,
    "cachedData" JSONB,
    "totalBalance" DOUBLE PRECISION,
    "lastSyncedAt" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SplitserAccount_pkey" PRIMARY KEY ("id")
);
-- AddForeignKey
ALTER TABLE "SplitserAccount"
ADD CONSTRAINT "SplitserAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;