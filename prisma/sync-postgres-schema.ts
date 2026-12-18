import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..");
const SOURCE = path.join(ROOT, "prisma/schema.prisma");
export const POSTGRES_SCHEMA = path.join(ROOT, "prisma/postgres/schema.prisma");

const HEADER =
	"// GENERATED from prisma/schema.prisma with the provider set to postgresql.\n" +
	"// Do not edit: change prisma/schema.prisma instead.\n\n";

/** Renders the PostgreSQL schema from the SQLite source schema. */
export function renderPostgresSchema(source: string): string {
	const datasource = /datasource\s+db\s*\{[^}]*provider\s*=\s*"sqlite"[^}]*\}/;
	if (!datasource.test(source)) {
		throw new Error('prisma/schema.prisma must declare `datasource db { provider = "sqlite" }`');
	}
	const body = source
		.replace(/^(\/\/[^\n]*\n)+\n?/, "")
		.replace(datasource, 'datasource db {\n  provider = "postgresql"\n}');
	return HEADER + body;
}

/** Writes prisma/postgres/schema.prisma if it is missing or stale. Returns its path. */
export function syncPostgresSchema(): string {
	const next = renderPostgresSchema(fs.readFileSync(SOURCE, "utf8"));
	const current = fs.existsSync(POSTGRES_SCHEMA) ? fs.readFileSync(POSTGRES_SCHEMA, "utf8") : null;
	if (current !== next) {
		fs.mkdirSync(path.dirname(POSTGRES_SCHEMA), { recursive: true });
		fs.writeFileSync(POSTGRES_SCHEMA, next);
	}
	return POSTGRES_SCHEMA;
}
