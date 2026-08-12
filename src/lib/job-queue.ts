import { prisma } from "./db"
import { remixVideoAsync } from "./remixer-async"
import { downloadFromUrl } from "./downloader"
import { publishVideo } from "./publisher"
import { decryptJSON } from "./crypto"
import type { PlatformCredentials } from "./publishers"

export type JobType = "remix" | "download" | "publish"
export type JobStatus = "pending" | "processing" | "done" | "failed"

/** Progreso genérico de cualquier job. "stage" es string libre por tipo de job. */
export interface JobProgress {
  percent: number
  stage: string
  message?: string
}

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

export async function withRetry<T>(
  operation: () => Promise<T>,
  currentAttempt: number = 0,
  options: { label: string } = { label: "" }
): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (currentAttempt >= DEFAULT_RETRY.maxRetries) {
      throw error
    }
    const delay = calculateBackoff(currentAttempt, DEFAULT_RETRY)
    console.warn(`[Job Retry] Error en ${options.label}. Intento ${currentAttempt}/${DEFAULT_RETRY.maxRetries}. Reintentando en ${delay}ms...`)
    await sleep(delay)
    return withRetry(operation, currentAttempt + 1, options)
  }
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

/** Descarga asíncrona de video. */
async function handleDownload(
  jobId: string,
  payload: { url: string; remixId?: string },
  onProgress?: (p: JobProgress) => void,
) {
  onProgress?.({ percent: 5, stage: "downloading", message: "Iniciando descarga..." })

  const result = await downloadFromUrl(payload.url, (pct) => {
    const scaled = 5 + Math.round(pct * 0.75)
    onProgress?.({ percent: scaled, stage: "downloading", message: `Descargando: ${pct}%` })
  })

  await prisma.job.update({
    where: { id: jobId },
    data: { progress: 80 },
  })

  if (payload.remixId) {
    await prisma.remix.update({
      where: { id: payload.remixId },
      data: {
        originalVideo: result.filePath,
        title: result.meta.title ?? null,
        thumbnailUrl: result.meta.thumbnail ?? null,
        status: "downloaded",
      },
    })
  }

  onProgress?.({ percent: 100, stage: "done", message: "Descarga completada" })
  return { filePath: result.filePath, meta: result.meta }
}

/** Publicación asíncrona multi-plataforma. */
async function handlePublish(
  jobId: string,
  userId: string,
  payload: {
    remixId?: string
    clientId?: string
    videoPath: string
    copy: string
    platforms: string[]
  },
  onProgress?: (p: JobProgress) => void,
) {
  // Cargar credenciales del usuario (mismo flujo que /api/publish)
  let credentials: PlatformCredentials = {}
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { platformTokens: true },
    })
    if (user?.platformTokens) {
      credentials = decryptJSON<PlatformCredentials>(user.platformTokens)
    }
  } catch {
    console.warn("[Job publish] No se pudieron cargar credenciales del usuario")
  }

  const total = payload.platforms.length
  const { results } = await publishVideo({
    videoPath: payload.videoPath,
    copy: payload.copy,
    platforms: payload.platforms,
    credentials,
  })

  // Persistir SocialPost si tenemos remixId
  if (payload.remixId) {
    await prisma.socialPost.createMany({
      data: results.map((r) => ({
        remixId: payload.remixId as string,
        clientId: payload.clientId,
        platform: r.platform,
        status: r.status === "error" ? "error" : "published",
        postUrl: r.postUrl,
        error: r.error,
      })),
    })

    const allPublished = results.every((r) => r.status === "published")
    const anyPublished = results.some((r) => r.status === "published")
    const overall = allPublished ? "published" : anyPublished ? "partially_published" : "draft"

    await prisma.remix.update({
      where: { id: payload.remixId },
      data: { status: overall },
    })
  }

  const succeeded = results.filter((r) => r.status === "published").length
  onProgress?.({
    percent: 100,
    stage: "done",
    message: `Publicado en ${succeeded}/${total} plataformas`,
  })

  return { results }
}

export async function processJob(
  jobId: string,
  onProgress?: (progress: JobProgress) => void,
  retryConfig: RetryConfig = DEFAULT_RETRY,
): Promise<void> {
  const job = await prisma.job.findUnique({ where: { id: jobId } })
  if (!job || job.status !== "pending") return

  await prisma.job.update({
    where: { id: jobId },
    data: { status: "processing" },
  })

  let lastError: Error | null = null
  const startedAt = Date.now()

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
        case "download": {
          result = await handleDownload(jobId, payload, onProgress)
          await prisma.job.update({
            where: { id: jobId },
            data: { progress: 90 },
          })
          break
        }
        case "publish": {
          result = await handlePublish(jobId, job.userId, payload, onProgress)
          await prisma.job.update({
            where: { id: jobId },
            data: { progress: 90 },
          })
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
          stats: JSON.stringify({
            attempt: attempt + 1,
            processingTimeMs: Date.now() - startedAt,
          }),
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
          stats: JSON.stringify({
            attempt: attempt + 1,
            maxRetries: retryConfig.maxRetries,
            processingTimeMs: Date.now() - startedAt,
          }),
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
