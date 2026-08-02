import { PrismaClient } from "../generated/prisma/client"
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3"

const databaseUrl = process.env.DATABASE_URL ?? "file:./prisma/dev.db"

const adapter = new PrismaBetterSqlite3({
  url: databaseUrl.replace("file:", ""),
  timeout: 5000,
})

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

const isNewClient = !globalForPrisma.prisma
export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter })

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma

// WAL: readers concurrentes + 1 writer sin bloquear lectores. Persiste en el
// db file; fire-and-forget porque solo necesita tener efecto una vez y el
// timeout del adapter ya cubre busy_timeout para cada conexión.
if (isNewClient) {
  void prisma.$queryRawUnsafe("PRAGMA journal_mode=WAL").catch(() => {})
}
