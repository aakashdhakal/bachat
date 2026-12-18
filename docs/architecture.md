# Bachat Architecture

Bachat is a personal finance & expense tracker built with Next.js (App Router), Prisma (SQLite by default, PostgreSQL optional), and NextAuth v5. It supports manual bank/wallet/cash accounts, statement CSV/XLSX import, budgets, savings goals, lending/borrowing ledger, MeroShare portfolio tracking, Splitser shared expenses, and live utility bill tracking for NEA Electricity and WorldLink ISP.

## Directory Layout

- `app/` — Next.js App Router pages and `/api/v1/*` route handlers
  - `app/api/v1/sync/` — Centralized read/write state synchronization
  - `app/api/v1/nea-bill/` — NEA electricity bill & history endpoints
  - `app/api/v1/worldlink/` — WorldLink ISP bill endpoint
  - `app/api/v1/meroshare/` — MeroShare portfolio endpoint
  - `app/api/v1/splitser/` — Splitser integration endpoints
  - `app/api/v1/transactions/` — Transaction CRUD, parsing, and bulk import
  - `app/api/v1/notifications/` & `app/api/v1/push/` — Notifications & push delivery
- `components/` — React UI components, modals, charts, and primitives (`components/ui/`)
- `lib/` — Shared utilities, Prisma client factory (`lib/prisma.ts`, `lib/db-provider.ts`), `BudgetContext`, Nepali BS/AD date helpers, and server helpers (`lib/server/`)
- `prisma/` — SQLite default schema (`prisma/schema.prisma`) and optional PostgreSQL schema (`prisma/postgres/schema.prisma`)
- `docs/` — Architecture, API reference, design system, and notifications documentation
