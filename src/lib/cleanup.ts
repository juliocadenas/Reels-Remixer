import { readdir, stat, unlink } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import { prisma } from "./db"

const STORAGE_DIR = path.join(process.cwd(), "storage")
const FILE_TTL_DAYS = parseInt(process.env.FILE_TTL_DAYS || "7", 10)
const JOB_TTL_DAYS = 30

async function cleanDirectory(dir: string, maxAgeMs: number): Promise<number> {
  if (!existsSync(dir)) return 0

  const now = Date.now()
  let removed = 0
  const entries = await readdir(dir)

  for (const entry of entries) {
    const filePath = path.join(dir, entry)
    try {
      const s = await stat(filePath)
      if (s.isFile() && now - s.mtimeMs > maxAgeMs) {
        await unlink(filePath)
        removed++
      }
    } catch {
      // ignore individual file errors
    }
  }

  return removed
}

export async function runCleanup(): Promise<{ filesRemoved: number; jobsRemoved: number }> {
  const fileMaxAge = FILE_TTL_DAYS * 24 * 60 * 60 * 1000
  const jobMaxAge = JOB_TTL_DAYS * 24 * 60 * 60 * 1000

  const uploadsRemoved = await cleanDirectory(path.join(STORAGE_DIR, "uploads"), fileMaxAge)
  const remixedRemoved = await cleanDirectory(path.join(STORAGE_DIR, "remixed"), fileMaxAge)

  const cutoff = new Date(Date.now() - jobMaxAge)
  const jobsResult = await prisma.job.deleteMany({
    where: {
      status: { in: ["done", "failed"] },
      createdAt: { lt: cutoff },
    },
  })

  return {
    filesRemoved: uploadsRemoved + remixedRemoved,
    jobsRemoved: jobsResult.count,
  }
}

let cleanupInterval: ReturnType<typeof setInterval> | null = null

export function startCleanupScheduler(intervalMs = 24 * 60 * 60 * 1000) {
  if (cleanupInterval) return
  cleanupInterval = setInterval(() => {
    runCleanup().catch((err) => {
      console.error("[Cleanup] Error:", err)
    })
  }, intervalMs)
  if (cleanupInterval && typeof cleanupInterval === "object" && "unref" in cleanupInterval) {
    cleanupInterval.unref()
  }
}

export function stopCleanupScheduler() {
  if (cleanupInterval) {
    clearInterval(cleanupInterval)
    cleanupInterval = null
  }
}
