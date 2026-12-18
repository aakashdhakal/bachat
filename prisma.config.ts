import { defineConfig } from "prisma/config";
import { getDatabaseProvider, getDatabaseUrl, normalizedSqliteUrl } from "./lib/db-provider";
import { syncPostgresSchema } from "./prisma/sync-postgres-schema";

// Load env like Next does (.env.local wins over .env); variables already set are kept.
for (const file of [".env.local", ".env"]) {
	try {
		process.loadEnvFile(file);
	} catch {}
}

// DATABASE_URL picks the database:
//   unset / file:...      -> SQLite   (prisma/schema.prisma, prisma/migrations)
//   postgresql://...      -> Postgres (prisma/postgres/schema.prisma, prisma/postgres/migrations)
const url = getDatabaseUrl();
const isPostgres = getDatabaseProvider(url) === "postgresql";

export default defineConfig({
	schema: isPostgres ? syncPostgresSchema() : "prisma/schema.prisma",
	migrations: {
		path: isPostgres ? "prisma/postgres/migrations" : "prisma/migrations",
		seed: "npx tsx ./prisma/seed.ts",
	},
	datasource: {
		// Postgres: DIRECT_URL (session-mode pooler) for migrations if set.
		url: isPostgres ? process.env["DIRECT_URL"] || url : normalizedSqliteUrl(url),
	},
});
