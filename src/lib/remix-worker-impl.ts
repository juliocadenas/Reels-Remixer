import { parentPort, workerData } from "worker_threads"
import { remixVideoAsync } from "./remixer-async"
import { downloadFromUrl } from "./downloader"
import { publishVideo } from "./publisher"
import { withRetry } from "./job-queue"
import { decryptJSON } from "./crypto"
import type { JobType } from "./job-queue"

const { type, payload, userId } = workerData as {
  type: JobType
  payload: Record<string, unknown>
  userId: string
}

function report(percent: number, stage: string, message?: string) {
  parentPort?.postMessage({ percent, stage, message })
}

;(async () => {
  try {
    let result: unknown

    switch (type) {
      case "download": {
        const p = payload as { url: string; remixId?: string }
        report(5, "downloading", "Iniciando descarga...")
        const r = await withRetry(() => downloadFromUrl(p.url), 0, { label: "Download" })
        report(100, "done", "Descarga completada")
        result = { filePath: r.filePath, meta: r.meta }
        break
      }

      case "remix": {
        const p = payload as { absInput: string; options: Record<string, unknown> }
        const opts = p.options as unknown as Parameters<typeof remixVideoAsync>[1]
        result = await withRetry(() => remixVideoAsync(p.absInput, opts, (progress) => {
          const pct = Math.min(99, progress.percent)
          report(pct, progress.stage, progress.message)
        }), 0, { label: "Remix" })
        break
      }

      case "publish": {
        const p = payload as {
          remixId?: string
          videoPath: string
          copy: string
          platforms: string[]
        }
        let credentials = (payload as { credentials?: string }).credentials as
          | Record<string, unknown>
          | undefined

        if (!credentials && userId) {
           try {
            const db = await import("./db")
            const user = await db.prisma.user.findUnique({
              where: { id: userId },
              select: { platformTokens: true },
            })
            if (user?.platformTokens) {
              credentials = decryptJSON<Record<string, unknown>>(user.platformTokens)
            }
          } catch {
            // continue sin credenciales
          }
        }

        report(10, "publishing", `Publicando en ${(p.platforms || []).length} plataformas...`)
        const r = await withRetry(() => publishVideo({
          videoPath: p.videoPath,
          copy: p.copy,
          platforms: p.platforms,
          credentials: credentials ?? {},
        }), 0, { label: "Publish" })
        const succeeded = r.results.filter((x: { status: string }) => x.status === "published").length
        report(100, "done", `Publicado en ${succeeded}/${p.platforms.length} plataformas`)
        result = r
        break
      }

      default:
        throw new Error(`Unknown job type: ${type}`)
    }

    parentPort?.postMessage({ done: true, result })
  } catch (err) {
    parentPort?.postMessage({
      done: true,
      error: err instanceof Error ? err.message : String(err),
    })
  }
})()
