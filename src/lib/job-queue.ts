import { prisma } from "./db"
import { remixVideoAsync, type RemixProgress } from "./remixer-async"

export type JobType = "remix" | "download" | "publish"
export type JobStatus = "pending" | "processing" | "done" | "failed"

interface RetryConfig {
  maxRetries: number
  baseDelayMs: number
  maxDelayMs: number
}

const DEFAULT_RETRY: RetryConfig = {
  maxRetries: 3,
  baseDelayMs: 5000,
  maxDelayMs: 60000,
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function calculateBackoff(attempt: number, config: RetryConfig): number {
  const delay = Math.min(config.baseDelayMs * Math.pow(2, attempt), config.maxDelayMs)
  return delay + Math.random() * 1000 // jitter
}

export async function enqueueJob(type: JobType, userId: string, payload: unknown): Promise<string> {
  const job = await prisma.job.create({
    data: {
      type,
      userId,
      payload: JSON.stringify(payload),
      status: "pending",
      retryCount: 0,
    },
  })
  return job.id
}

export async function getJob(jobId: string) {
  return prisma.job.findUnique({ where: { id: jobId } })
}

export async function processJob(
  jobId: string,
  onProgress?: (progress: RemixProgress) => void,
  retryConfig: RetryConfig = DEFAULT_RETRY,
): Promise<void> {
  const job = await prisma.job.findUnique({ where: { id: jobId } })
  if (!job || job.status !== "pending") return

  await prisma.job.update({
    where: { id: jobId },
    data: { status: "processing" },
  })

  let lastError: Error | null = null

  for (let attempt = 0; attempt <= retryConfig.maxRetries; attempt++) {
    try {
      await prisma.job.update({
        where: { id: jobId },
        data: { 
          status: attempt > 0 ? "retrying" : "processing",
          retryCount: attempt,
        },
      })

      const payload = JSON.parse(job.payload)
      let result: unknown

      switch (job.type) {
        case "remix": {
          const remixResult = await remixVideoAsync(
            payload.absInput,
            payload.options,
            (progress) => {
              const pct = Math.min(99, progress.percent)
              prisma.job.update({
                where: { id: jobId },
                data: { progress: pct },
              }).catch(() => {})
              onProgress?.(progress)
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
        where: { id: jobId },
        data: {
          status: "done",
          progress: 100,
          result: JSON.stringify(result),
          completedAt: new Date(),
        },
      })
      onProgress?.({ percent: 100, stage: "done", message: "Completado" })
      return

    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      
      if (attempt < retryConfig.maxRetries) {
        const delay = calculateBackoff(attempt, retryConfig)
        await prisma.job.update({
          where: { id: jobId },
          data: { 
            status: "retrying",
            error: `${lastError.message} — reintentando en ${Math.round(delay/1000)}s (intento ${attempt + 1}/${retryConfig.maxRetries})`,
          },
        })
        onProgress?.({ 
          percent: Math.min(99, (attempt + 1) * 25), 
          stage: "error", 
          message: `Error: ${lastError.message}. Reintentando...` 
        })
        await sleep(delay)
        continue
      }

      // Último intento fallido
      await prisma.job.update({
        where: { id: jobId },
        data: {
          status: "failed",
          error: lastError.message,
          failedAt: new Date(),
        },
      })
      onProgress?.({ percent: 100, stage: "error", message: `Falló: ${lastError.message}` })
      throw lastError
    }
  }
}

export async function getStaleJobs(minutes = 1): Promise<string[]> {
  const stale = await prisma.job.findMany({
    where: {
      status: "pending",
      createdAt: {
        lte: new Date(Date.now() - minutes * 60 * 1000),
      },
    },
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: 5,
  })
  return stale.map((j) => j.id)
}

export async function requeueFailedJobs(maxAgeHours = 24): Promise<number> {
  const failed = await prisma.job.findMany({
    where: {
      status: "failed",
      failedAt: {
        gte: new Date(Date.now() - maxAgeHours * 60 * 60 * 1000),
      },
    },
    select: { id: true },
  })
  
  for (const job of failed) {
    await prisma.job.update({
      where: { id: job.id },
      data: { 
        status: "pending", 
        retryCount: 0,
        error: null,
        failedAt: null,
      },
    })
  }
  return failed.length
}