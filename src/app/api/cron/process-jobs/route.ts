import { NextRequest, NextResponse } from "next/server"
import { getStaleJobs, processJob } from "@/lib/job-queue"

export async function GET(request: NextRequest) {
  const auth = request.headers.get("authorization")
  const expected = `Bearer ${process.env.CRON_SECRET}`
  if (!process.env.CRON_SECRET || auth !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const stale = await getStaleJobs(1)
  if (stale.length === 0) {
    return NextResponse.json({ processed: 0 })
  }

  let processed = 0
  for (const jobId of stale) {
    try {
      await processJob(jobId)
      processed++
    } catch {
      // ya se marcó como failed en processJob
    }
  }

  return NextResponse.json({ processed, total: stale.length })
}