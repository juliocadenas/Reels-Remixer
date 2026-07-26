import { prisma } from "./db"
import { remixVideoAsync } from "./remixer-async"

export type JobType = "remix" | "download" | "publish"
export type JobStatus = "pending" | "processing" | "done" | "failed"

export async function enqueueJob(type: JobType, userId: string, payload: unknown): Promise<string> {
  const job = await prisma.job.create({
    data: {
      type,
      userId,
      payload: JSON.stringify(payload),
      status: "pending",
    },
  })
  processQueue()
  return job.id
}

export async function getJob(jobId: string) {
  return prisma.job.findUnique({ where: { id: jobId } })
}

let processing = false

async function processQueue() {
  if (processing) return
  processing = true

  try {
    while (true) {
      const job = await prisma.job.findFirst({
        where: { status: "pending" },
        orderBy: { createdAt: "asc" },
      })

      if (!job) break

      await prisma.job.update({
        where: { id: job.id },
        data: { status: "processing" },
      })

      try {
        const payload = JSON.parse(job.payload)
        let result: unknown

        switch (job.type) {
          case "remix": {
            const remixResult = await remixVideoAsync(
              payload.absInput,
              payload.options,
              (progress) => {
                prisma.job.update({
                  where: { id: job.id },
                  data: { progress },
                }).catch(() => {})
              },
            )
            result = remixResult

            if (payload.remixId) {
              await prisma.remix.update({
                where: { id: payload.remixId },
                data: {
                  remixedVideo: remixResult.outputFile ?? null,
                  status: "remixed",
                },
              })
            }
            break
          }
          default:
            throw new Error(`Unknown job type: ${job.type}`)
        }

        await prisma.job.update({
          where: { id: job.id },
          data: {
            status: "done",
            progress: 100,
            result: JSON.stringify(result),
          },
        })
      } catch (err) {
        await prisma.job.update({
          where: { id: job.id },
          data: {
            status: "failed",
            error: err instanceof Error ? err.message : "Unknown error",
          },
        })
      }
    }
  } finally {
    processing = false
  }
}
