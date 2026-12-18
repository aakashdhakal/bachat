# Contributing to Bachat

Thank you for your interest in contributing to **Bachat**! Whether you are fixing a bug, adding a feature, improving documentation, or reporting an issue, your help is welcome.

## Code of Conduct

Please note that this project follows a [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code.

## Getting Started

### Prerequisites

- **Node.js** `>= 22.x`
- **npm** (comes with Node.js)
- **Git**
- Optional: **PostgreSQL** (SQLite is used by default and requires no setup)

### Local Setup

1. **Fork** the repository on GitHub and **clone** your fork:

   ```bash
   git clone https://github.com/<your-username>/bachat.git
   cd bachat
   ```

2. **Install dependencies**:

   ```bash
   npm install
   ```

3. **Set up environment variables**:

   Copy `.env.example` to `.env.local` and adjust for local development:

   ```env
   DATABASE_URL="file:./data/bachat.db"
   NEXTAUTH_URL="http://localhost:3000"
   NEXTAUTH_SECRET="local-development-secret-change-me"
   ```

4. **Run migrations & seed default categories**:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

5. **Start the development server**:

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000` in your browser.

## Database Changes

Bachat supports **SQLite** (default) and **PostgreSQL** (optional).

- Edit models **only** in `prisma/schema.prisma`.
- The PostgreSQL schema (`prisma/postgres/schema.prisma`) is generated from it automatically.
- Whenever you change the Prisma schema, create migrations for **both** databases:

  ```bash
  DATABASE_URL="file:./data/bachat.db" npx prisma migrate dev --name describe_your_change
  DATABASE_URL="postgresql://user:pass@localhost:5432/bachat_dev" npx prisma migrate dev --name describe_your_change
  ```

## Making Changes

1. Create a new branch from `main`:

   ```bash
   git checkout -b feat/your-feature-name
   ```

   Use a clear prefix such as `feat/`, `fix/`, `docs/`, `refactor/`, or `chore/`.

2. Keep changes focused and well-scoped. Avoid unrelated formatting changes.

3. Run checks before opening a pull request:

   ```bash
   npm run lint
   npm run test:db
   npm run build
   ```

4. Commit your changes using clear, descriptive commit messages (Conventional Commits style is encouraged, e.g. `feat: add CSV export for ledger`, `fix: handle empty NEA bill history`).

## Opening a Pull Request

- Push your branch to your fork and open a Pull Request against `main`.
- Fill out the PR template completely.
- Include screenshots or screen recordings for any UI changes.
- Link any related issues (e.g. `Closes #123`).

## Reporting Bugs & Requesting Features

- Search existing [Issues](https://github.com/aakashdhakal/bachat/issues) first to avoid duplicates.
- Use the **Bug Report** or **Feature Request** issue template when creating a new issue.
- For security vulnerabilities, please follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

## Useful Documentation

- [Architecture Overview](docs/architecture.md)
- [API Reference](docs/api-reference.md)
- [Design System](docs/design-system.md)
- [Notifications & Push](docs/notifications-and-fcm.md)
