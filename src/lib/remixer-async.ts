import { execFile } from "child_process"
import { randomUUID } from "crypto"
import { mkdir, copyFile, writeFile, unlink } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import type { RemixResult } from "./types"
import type { RemixOptions } from "./remix-args"
import {
  buildRemixPlan,
  buildFFmpegArgs,
  type RemixFSContext,
} from "./remix-args"

const UPLOADS_DIR = path.join(process.cwd(), "storage", "uploads")
const OUTPUT_DIR = path.join(process.cwd(), "storage", "remixed")

function execFileAsync(cmd: string, args: string[], timeout = 300000): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = execFile(cmd, args, { encoding: "utf-8", timeout })
    let stdout = ""
    let stderr = ""
    child.stdout?.on("data", (chunk) => { stdout += chunk.toString() })
    child.stderr?.on("data", (chunk) => { stderr += chunk.toString() })
    child.on("error", reject)
    child.on("close", (code) => code === 0 ? resolve({ stdout, stderr }) : reject(new Error(`ffmpeg exited with code ${code}: ${stderr}`)))
  })
}

export function getInfo(input: string) {
  return execFileAsync("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration:stream=width,height,codec_type",
    "-of", "json",
    input,
  ], 30000).then(({ stdout }) => {
    const data = JSON.parse(stdout)
    const vs = data.streams?.find((s: { codec_type?: string }) => s.codec_type === "video") || {}
    return {
      duration: parseFloat(data.format?.duration || "0"),
      width: parseInt(vs.width || "0"),
      height: parseInt(vs.height || "0"),
    }
  })
}

export interface RemixProgress {
  percent: number
  stage: "probe" | "building" | "encoding" | "done" | "error"
  message?: string
}

const fsContext: RemixFSContext = {
  uploadsDir: UPLOADS_DIR,
  outputDir: OUTPUT_DIR,
  existsSync,
  writeSrt: async (p, c) => { await writeFile(p, c, "utf-8") },
  unlinkSrt: async (p) => { await unlink(p).catch(() => {}) },
}

export async function remixVideoAsync(
  absInput: string,
  options: RemixOptions,
  onProgress?: (progress: RemixProgress) => void,
): Promise<RemixResult> {
  const report = (p: RemixProgress) => { onProgress?.(p) }

  report({ percent: 5, stage: "probe", message: "Analizando video..." })

  if (!existsSync(OUTPUT_DIR)) await mkdir(OUTPUT_DIR, { recursive: true })
  if (!existsSync(absInput)) throw new Error(`Input not found: ${absInput}`)

  const info = await getInfo(absInput)
  const outId = randomUUID()

  const { plan, totalDuration } = buildRemixPlan(options, info, fsContext, outId)

  report({ percent: 15, stage: "building", message: "Construyendo filtro..." })

  if (plan.srtFile) {
    await writeFile(plan.srtFile, options.captions ?? "", "utf-8")
  }

  if (plan.noOp) {
    await copyFile(absInput, plan.outPath)
    report({ percent: 100, stage: "done", message: "Copiado sin cambios" })
    return { outputFile: plan.outputFile, duration: info.duration }
  }

  const ffmpegArgs = buildFFmpegArgs(plan)

  // Insertamos flags de progreso SSE al inicio (ffmpeg los acepta en cualquier orden).
  const progressFlags = ["-progress", "pipe:1", "-nostats"]
  const cmdArgs = [...progressFlags, ...ffmpegArgs]

  const timeoutMs = parseInt(process.env.FFMPEG_TIMEOUT_MS || "300000", 10)

  report({ percent: 20, stage: "encoding", message: "Codificando video..." })

  await new Promise<void>((resolve, reject) => {
    const child = execFile("ffmpeg", cmdArgs, { timeout: timeoutMs }, (error) => {
      if (error) reject(error)
      else resolve()
    })

    if (child.stdout && onProgress) {
      let buffer = ""
      child.stdout.on("data", (chunk: Buffer) => {
        buffer += chunk.toString()
        const lines = buffer.split("\n")
        buffer = lines.pop() || ""
        for (const line of lines) {
          if (line.startsWith("out_time_us=")) {
            const us = parseInt(line.split("=")[1], 10)
            if (us > 0 && totalDuration > 0) {
              const percent = Math.min(99, Math.round((us / 1_000_000 / totalDuration) * 100))
              report({ percent, stage: "encoding", message: `Codificando: ${percent}%` })
            }
          } else if (line.startsWith("progress=")) {
            const stage = line.split("=")[1]
            if (stage === "end") {
              report({ percent: 100, stage: "done", message: "Finalizado" })
            }
          }
        }
      })
    }
  })

  if (plan.srtFile) await unlink(plan.srtFile).catch(() => {})

  report({ percent: 100, stage: "done", message: "Completado" })
  return { outputFile: plan.outputFile, duration: info.duration }
}
