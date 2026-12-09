import { PrismaClient } from "@prisma/client";

/**
 * Einziger Ort, an dem der Prisma-Client erzeugt wird.
 * Der eigentliche Datenzugriff liegt in lib/repo.ts – beim Wechsel auf
 * Postgres/D1 muss nur diese Schicht angepasst werden.
 */
const globalForPrisma = globalThis as unknown as { hausboardPrisma?: PrismaClient };

export const prisma =
  globalForPrisma.hausboardPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.hausboardPrisma = prisma;
}
