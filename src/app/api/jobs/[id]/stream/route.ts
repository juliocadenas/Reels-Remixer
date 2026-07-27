import { NextRequest } from "next/server"
import { getSession } from "@/lib/auth"
import { getJob, processJob } from "@/lib/job-queue"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 })
  }

  const { id } = await params

  const job = await getJob(id)
  if (!job || job.userId !== session.user.id) {
    return new Response(JSON.stringify({ error: "Not found" }), { status: 404 })
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`))
      }

      if (job.status === "pending") {
        try {
          await processJob(id, (progress) => {
            send({ status: "processing", progress })
          })
          const done = await getJob(id)
          send({
            status: "done",
            progress: 100,
            result: done?.result ? JSON.parse(done.result) : null,
          })
        } catch (err) {
          const failed = await getJob(id)
          send({
            status: "failed",
            error: failed?.error ?? (err instanceof Error ? err.message : "Unknown error"),
          })
        }
        controller.close()
        return
      }

      let attempts = 0
      const maxAttempts = 600

      while (attempts < maxAttempts) {
        attempts++
        const current = await getJob(id)
        if (!current) {
          send({ status: "failed", error: "Job not found" })
          break
        }

        send({
          status: current.status,
          progress: current.progress,
          result: current.result ? JSON.parse(current.result) : null,
          error: current.error,
        })

        if (current.status === "done" || current.status === "failed") break

        await new Promise((r) => setTimeout(r, 1000))
      }
      controller.close()
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  })
}