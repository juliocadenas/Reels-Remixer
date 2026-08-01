import { NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getJob } from "@/lib/job-queue"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const job = await getJob(id)

    if (!job || job.userId !== session.user.id) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 })
    }

    const result = job.result ? JSON.parse(job.result) : null

    return NextResponse.json({
      job: {
        id: job.id,
        type: job.type,
        status: job.status,
        progress: job.progress,
        retryCount: job.retryCount,
        error: job.error,
        result,
        stats: job.stats ? JSON.parse(job.stats) : null,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
        completedAt: job.completedAt ?? null,
        failedAt: job.failedAt ?? null,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch job"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
