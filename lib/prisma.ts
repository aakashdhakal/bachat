import { PrismaClient } from "@prisma/client";
import { createPrismaClient } from "./prisma-client-factory";

const globalForPrisma = globalThis as unknown as {
	prisma: PrismaClient | undefined;
};

// In development, if a new model was generated while server was running, recreate the client
if (
	globalForPrisma.prisma &&
	(!(globalForPrisma.prisma as any).loan ||
		!(globalForPrisma.prisma as any).splitserAccount ||
		!(globalForPrisma.prisma as any).notification)
) {
	globalForPrisma.prisma = undefined;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
	globalForPrisma.prisma = prisma;
}
