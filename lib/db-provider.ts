/**
 * Which database Bachat talks to, decided by DATABASE_URL:
 *
 *   - unset, or `file:...`            -> SQLite (the default, zero setup)
 *   - `postgres://` / `postgresql://` -> PostgreSQL
 *
 * Used by prisma.config.ts (to pick the schema + migrations folder) and by the
 * Prisma client factory (to pick the driver adapter). Keep it dependency-free.
 */
import path from "node:path";

export type DatabaseProvider = "sqlite" | "postgresql";

export const DEFAULT_SQLITE_URL = "file:./data/bachat.db";

export function getDatabaseUrl(): string {
	const url = process.env.DATABASE_URL?.trim();
	return url ? url : DEFAULT_SQLITE_URL;
}

export function getDatabaseProvider(url: string = getDatabaseUrl()): DatabaseProvider {
	if (/^postgres(ql)?:\/\//i.test(url)) return "postgresql";
	if (/^file:/i.test(url)) return "sqlite";
	throw new Error(
		`Unsupported DATABASE_URL scheme. Use "file:./data/bachat.db" for SQLite or "postgresql://..." for PostgreSQL.`,
	);
}

/** Absolute filesystem path of a `file:` SQLite URL (relative paths resolve from the working directory). */
export function sqliteFilePath(url: string = getDatabaseUrl()): string {
	const raw = url.replace(/^file:/i, "").split("?")[0];
	return path.resolve(process.cwd(), raw);
}

/** `file:` URL with an absolute path, so the CLI and the app always open the same file. */
export function normalizedSqliteUrl(url: string = getDatabaseUrl()): string {
	return `file:${sqliteFilePath(url)}`;
}

/** Case-insensitive `contains` filter that works on both databases. */
export function containsInsensitive(value: string) {
	// SQLite's LIKE is already case-insensitive for ASCII, and its client rejects `mode`.
	return getDatabaseProvider() === "postgresql"
		? ({ contains: value, mode: "insensitive" } as { contains: string })
		: { contains: value };
}
