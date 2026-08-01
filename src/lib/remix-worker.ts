import { Worker } from "worker_threads"
import { dirname, join } from "path"
import { fileURLToPath } from "url"
import type { JobType } from "./job-queue"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const WORKER_SCRIPT = join(__dirname, "remix-worker-impl.ts")

/**
 * Ejecuta un job en un worker_thread aislado para no bloquear el event loop del
 * server durante operaciones CPU-intensivas (FFmpeg, descargas, publicación).
 *
 * Reporta progreso vía onProgress. El worker se auto-termina al terminar.
 *
 * NOTA (J decision): en producción (Vercel), los imports @/ no resuelven dentro
 * de worker_threads porque Node no respeta tsconfig paths. Este worker usa
 * imports relativos + import.meta.url pathing para ser compatible. Se activa
 * cuando process.env.USE_WORKER_THREADS === "1" (default off hasta validado en prod).
 */
export async function runJobInWorker(
  type: JobType,
  payload: Record<string, unknown>,
  userId: string,
  timeoutMs = 5 * 60 * 1000,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_SCRIPT, {
      workerData: { type, payload, userId },
    })

    const timer = setTimeout(() => {
      worker.terminate().catch(() => {})
      reject(new Error(`Worker timeout after ${timeoutMs}ms (${type})`))
    }, timeoutMs)

    worker.on("message", (msg: { result?: unknown; error?: string }) => {
      if (msg.error) {
        clearTimeout(timer)
        worker.terminate().catch(() => {})
        reject(new Error(msg.error))
      } else if (msg.result !== undefined) {
        clearTimeout(timer)
        worker.terminate().catch(() => {})
        resolve(msg.result)
      }
    })

    worker.on("error", (err) => {
      clearTimeout(timer)
      worker.terminate().catch(() => {})
      reject(err)
    })

    worker.on("exit", (code) => {
      if (code !== 0) {
        clearTimeout(timer)
        reject(new Error(`Worker exited with code ${code}`))
      }
    })
  })
}
