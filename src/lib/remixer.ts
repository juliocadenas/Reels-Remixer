import { execFileSync } from "child_process"
import { randomUUID } from "crypto"
import { mkdir, copyFile, writeFile, unlink } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import type { RemixResult } from "./types"
import {
  buildRemixPlan,
  buildFFmpegArgs,
  type RemixFSContext,
  type RemixOptions,
} from "./remix-args"

const UPLOADS_DIR = path.join(process.cwd(), "storage", "uploads")
const OUTPUT_DIR = path.join(process.cwd(), "storage", "remixed")

export function getInfo(input: string) {
  const json = execFileSync("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration:stream=width,height,codec_type",
    "-of", "json",
    input,
  ], { encoding: "utf-8", timeout: 30000 }).toString()
  const data = JSON.parse(json)
  const vs = data.streams?.find((s: { codec_type?: string }) => s.codec_type === "video") || {}
  return {
    duration: parseFloat(data.format?.duration || "0"),
    width: parseInt(vs.width || "0"),
    height: parseInt(vs.height || "0"),
  }
}

export async function ensureDirectories() {
  if (!existsSync(OUTPUT_DIR)) await mkdir(OUTPUT_DIR, { recursive: true })
}

const fsContext: RemixFSContext = {
  uploadsDir: UPLOADS_DIR,
  outputDir: OUTPUT_DIR,
  existsSync,
  writeSrt: async (p, c) => { await writeFile(p, c, "utf-8") },
  unlinkSrt: async (p) => { await unlink(p).catch(() => {}) },
}

export async function remixVideo(absInput: string, options: RemixOptions): Promise<RemixResult> {
  await ensureDirectories()
  if (!existsSync(absInput)) throw new Error(`Input not found: ${absInput}`)

  const info = getInfo(absInput)
  const outId = randomUUID()

  const planResult = buildRemixPlan(options, info, fsContext, outId)
  const { plan } = planResult

  // Escribe SRT si es necesario (IO fuera de buildRemixPlan).
  if (plan.srtFile) {
    await writeFile(plan.srtFile, options.captions ?? "", "utf-8")
  }

  if (plan.noOp) {
    await copyFile(absInput, plan.outPath)
    return { outputFile: plan.outputFile, duration: info.duration }
  }

  const ffmpegArgs = buildFFmpegArgs(plan)

  execFileSync("ffmpeg", ffmpegArgs, { timeout: 300000 })

  if (plan.srtFile) await unlink(plan.srtFile).catch(() => {})

  return { outputFile: plan.outputFile, duration: info.duration }
}
