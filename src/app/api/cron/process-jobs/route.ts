import { NextRequest, NextResponse } from "next/server"
import { getStaleJobs, processJob } from "@/lib/job-queue"

const MAX_CONCURRENT = Number(process.env.WORKER_POOL_SIZE || 4)

function poolLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void[]> {
  const results: Promise<void>[] = []
  let i = 0
  const run = async (): Promise<void> => {
    while (i < items.length) {
      const item = items[i++]
      await fn(item).catch(() => {})
    }
  }
  const workers = Math.min(limit, items.length)
  for (let w = 0; w < workers; w++) results.push(run())
  return Promise.all(results)
}

export async function GET(request: NextRequest) {
  const auth = request.headers.get("authorization")
  const expected = `Bearer ${process.env.CRON_SECRET}`
  if (!process.env.CRON_SECRET || auth !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const stale = await getStaleJobs(1)
  if (stale.length === 0) {
    return NextResponse.json({ processed: 0, total: 0 })
  }

  const processed = { count: 0 }
  await poolLimit(stale, MAX_CONCURRENT, async (jobId) => {
    await processJob(jobId)
    processed.count++
  })

  return NextResponse.json({ processed: processed.count, total: stale.length })
}
