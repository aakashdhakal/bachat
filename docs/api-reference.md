# API Reference

All routes live under `/api/v1/` and require a valid NextAuth session (except `/api/v1/auth/*` and `/api/health`).

## Core Endpoints

| Route | Method | Purpose |
| :--- | :--- | :--- |
| `/api/health` | GET | Container / uptime health check |
| `/api/v1/sync` | GET | Fetch full user state (accounts, transactions, categories, budgets, goals, bills, loans, settings, notifications) |
| `/api/v1/sync` | POST | Mutate user state (`upsertAccount`, `deleteAccount`, `upsertTransaction`, `deleteTransaction`, `upsertBudget`, `upsertSavingsGoal`, `upsertBill`, `updateSettings`, etc.) |
| `/api/v1/accounts` | GET / POST | List or create financial accounts |
| `/api/v1/transactions` | GET / POST | List or create transactions |
| `/api/v1/transactions/import` | POST | Bulk import parsed bank/wallet statement rows |
| `/api/v1/transactions/parse` | POST | Parse uploaded CSV/XLSX statement files |
| `/api/v1/analytics` | GET | Monthly spending, income, and category analytics |
| `/api/v1/nea-bill` | POST | Fetch live NEA electricity bill dues |
| `/api/v1/nea-bill/history` | POST | Fetch historical NEA electricity billing records |
| `/api/v1/worldlink` | POST | Fetch live WorldLink ISP subscription and payment details |
| `/api/v1/meroshare` | GET / POST | MeroShare portfolio sync |
| `/api/v1/splitser` | GET / POST | Splitser shared-expense sync |
| `/api/v1/notifications/*` | GET / POST | In-app notifications and web/FCM push subscriptions |
| `/api/v1/user/profile` | GET / PATCH | User profile & avatar management |
