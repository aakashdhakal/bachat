<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/logo-for-dark.svg">
  <img src="public/logo.svg" width="280" alt="Bachat Logo">
</picture>

### Self-Hosted, Privacy-First Personal Finance OS

Track accounts, budgets, lending ledgers, shared expenses, and Nepal utility & portfolio integrations — all on your own server with zero-config SQLite or PostgreSQL.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Docker Image](https://img.shields.io/docker/v/aakashdhakal/bachat?sort=semver&label=Docker)](https://hub.docker.com/r/aakashdhakal/bachat)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma)](https://www.prisma.io/)

[Features](#-features) · [Quick Start (Docker)](#-quick-start-with-docker) · [Local Development](#-local-development) · [Documentation](#-documentation) · [Contributing](#-contributing)

</div>

---

## ✨ What is Bachat?

**Bachat** (*बचत* — "Savings") is an open-source, self-hosted personal finance and expense tracking application designed for privacy and everyday speed. It works globally as a full-featured multi-account budget tracker, while also offering first-class support for **Nepal** — including Bikram Sambat (BS) dates and live integrations for **NEA Electricity**, **WorldLink ISP**, **MeroShare**, and **Splitser**.

Your financial data stays on your own machine or server — **SQLite** by default (single container, zero setup) with optional **PostgreSQL** support.

---

## 🚀 Features

### Core Personal Finance
- **Multi-Account Management**: Track Bank Accounts, Digital Wallets, Credit Cards, and Cash in one unified dashboard.
- **Transactions & Statement Import**: Create, edit, and delete income/expense entries, or bulk-import bank/wallet statements from **CSV / XLSX** with built-in duplicate prevention.
- **Budgets & Savings Goals**: Set category budgets, monitor monthly progress, and track savings targets.
- **Lending & Borrowing Ledger**: Keep a dedicated ledger of money lent to or borrowed from friends and family.
- **Categorized Spending**: 15+ pre-configured color-coded categories with icons, plus custom category support.
- **Nepali BS & Gregorian AD Dates**: Seamless support for both Bikram Sambat and Gregorian calendars.

### Nepal Integrations & Utilities
- **NEA Electricity Bills**: Fetch, calculate, and track monthly NEA electricity bills and history with SC-No lookup.
- **WorldLink Wi-Fi**: Monitor broadband subscription status, remaining days, and renewal dates.
- **MeroShare Portfolio**: Track share capital, live market value, daily P/L, and IPO updates.
- **Splitser**: Sync and manage shared group expenses.

### Privacy & Experience
- **Hide Amounts (Privacy Mode)**: Mask all monetary values across the UI with a single click.
- **Web Push & PWA Support**: Receive bill reminders and updates via browser push notifications.
- **Modern, Responsive UI**: Built with Tailwind CSS v4, Recharts analytics, dark mode support, and skeleton loading states.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | [Next.js 16](https://nextjs.org/) (App Router, Turbopack), [React 19](https://react.dev/) |
| **Database & ORM** | [Prisma 7](https://www.prisma.io/) — **SQLite** (default) or **PostgreSQL** (optional) |
| **Authentication** | [NextAuth.js v5](https://authjs.dev/) |
| **Styling & UI** | [Tailwind CSS v4](https://tailwindcss.com/), [Base UI](https://base-ui.com/), [Lucide Icons](https://lucide.dev/), [Recharts](https://recharts.org/) |
| **State & Data** | TanStack Query, SWR, IndexedDB persistence |
| **Deployment** | Docker & Docker Compose |

---

## 🐳 Quick Start with Docker

Bachat uses **SQLite by default**, so a single container is all you need.

### 1. Download Compose & Environment Files

```bash
mkdir bachat && cd bachat
curl -O https://raw.githubusercontent.com/aakashdhakal/bachat/main/docker-compose.yml
curl -o .env https://raw.githubusercontent.com/aakashdhakal/bachat/main/.env.example
```

### 2. Configure `.env`

Generate a strong secret for `NEXTAUTH_SECRET` and update `.env`:

```bash
openssl rand -base64 32
```

Set `NEXTAUTH_SECRET` to the generated value (and update `NEXTAUTH_URL` if deploying behind a domain).

### 3. Start Bachat

```bash
docker compose up -d
```

Open **`http://localhost:3000`** in your browser. Your SQLite database is persisted at `/data/bachat.db` on the `bachat_data` Docker volume.

### Optional: Use PostgreSQL Instead

In `.env`, comment out the SQLite `DATABASE_URL` and uncomment the PostgreSQL section:

```env
COMPOSE_PROFILES=postgres
DATABASE_URL=postgresql://bachat_user:bachat_password@postgres:5432/bachat_db?schema=public&sslmode=disable
```

Then run `docker compose up -d` to start Bachat alongside the bundled PostgreSQL 16 service.

To use an **external PostgreSQL** provider (Supabase, Neon, RDS, etc.), leave `COMPOSE_PROFILES` unset and set `DATABASE_URL` (plus `DIRECT_URL` if using a connection pooler).

> [!NOTE]
> On startup, the container automatically detects the database from `DATABASE_URL` and applies the matching migrations. Switching between SQLite and PostgreSQL does not automatically migrate existing data.

---

## ⚙️ Environment Variables

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `DATABASE_URL` | No | `file:/data/bachat.db` | Database connection URL (`file:` for SQLite, `postgresql://` for PostgreSQL). |
| `DIRECT_URL` | No | — | Direct PostgreSQL URL for migrations when `DATABASE_URL` uses a pooler. |
| `COMPOSE_PROFILES` | No | — | Set to `postgres` to start the bundled PostgreSQL container in Docker Compose. |
| `NEXTAUTH_URL` | Yes | `http://localhost:3000` | Public base URL of your Bachat instance. |
| `NEXTAUTH_SECRET` | Yes | — | Random secret used to sign sessions and JWTs. **Always change in production.** |
| `PORT` | No | `3000` | Port exposed by the application. |
| `UPLOAD_DIR` | No | `/uploads` | Directory for uploaded files/receipts inside the container. |

See [`.env.example`](.env.example) for a complete template.

---

## 💻 Local Development

### Prerequisites

- **Node.js** `>= 22.x`
- **npm**
- Optional: **PostgreSQL** (not required for SQLite)

### Setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/aakashdhakal/bachat.git
   cd bachat
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Create `.env.local`**

   ```env
   DATABASE_URL="file:./data/bachat.db"
   NEXTAUTH_URL="http://localhost:3000"
   NEXTAUTH_SECRET="your-local-development-secret"
   ```

4. **Run migrations & seed default categories**

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

5. **Start the development server**

   ```bash
   npm run dev
   ```

   Open **`http://localhost:3000`**.

### Dual-Database Workflow

`DATABASE_URL` determines the active database everywhere (app, Prisma CLI, and Docker):

| | SQLite (default) | PostgreSQL |
| :--- | :--- | :--- |
| `DATABASE_URL` | `file:./data/bachat.db` (or unset) | `postgresql://...` |
| Schema | `prisma/schema.prisma` | `prisma/postgres/schema.prisma` *(generated)* |
| Migrations | `prisma/migrations` | `prisma/postgres/migrations` |

Edit models **only** in `prisma/schema.prisma`; the PostgreSQL schema is regenerated automatically. After a schema change, generate migrations for **both** databases:

```bash
DATABASE_URL="file:./data/bachat.db" npx prisma migrate dev --name my_change
DATABASE_URL="postgresql://user:pass@localhost:5432/bachat_dev" npx prisma migrate dev --name my_change
```

---

## 📚 Documentation

- **[Architecture](docs/architecture.md)** — Project layout, data model, sync pipeline, and duplicate-prevention layers.
- **[API Reference](docs/api-reference.md)** — REST API endpoints, `/api/v1/sync` contract, and integration endpoints.
- **[Design System](docs/design-system.md)** — UI tokens, components, and visual guidelines.
- **[Notifications & Push](docs/notifications-and-fcm.md)** — Web Push setup and notification architecture.

---

## 🤝 Contributing

Contributions are welcome! Please read our **[Contributing Guide](CONTRIBUTING.md)** and **[Code of Conduct](CODE_OF_CONDUCT.md)** before submitting a pull request.

- Found a bug? [Open a Bug Report](https://github.com/aakashdhakal/bachat/issues/new?template=bug_report.yml)
- Have an idea? [Request a Feature](https://github.com/aakashdhakal/bachat/issues/new?template=feature_request.yml)

---

## 🔒 Security

If you discover a security vulnerability, please **do not** open a public issue. Follow our **[Security Policy](SECURITY.md)** to report it privately via GitHub Security Advisories.

---

## 📄 License

Bachat is open-source software licensed under the **[MIT License](LICENSE)**.
