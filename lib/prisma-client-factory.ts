import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { getDatabaseProvider, getDatabaseUrl, sqliteFilePath } from "./db-provider";

/** Builds a PrismaClient with the driver adapter that matches DATABASE_URL. */
export function createPrismaClient(): PrismaClient {
	const url = getDatabaseUrl();

	if (getDatabaseProvider(url) === "postgresql") {
		const adapter = new PrismaPg({
			connectionString: url,
			ssl: { rejectUnauthorized: false },
		});
		return new PrismaClient({ adapter });
	}

	const file = sqliteFilePath(url);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	const adapter = new PrismaBetterSqlite3({ url: `file:${file}` });
	return new PrismaClient({ adapter });
}
