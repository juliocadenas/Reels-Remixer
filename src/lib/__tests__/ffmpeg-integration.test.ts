import { describe, it, expect, beforeAll, afterAll } from "vitest"
import { execFileSync, execSync } from "child_process"
import { mkdtempSync, rmSync, existsSync, statSync, unlinkSync } from "fs"
import { join } from "path"
import { tmpdir } from "os"
import { remixVideo, getInfo } from "../remixer"
import { remixVideoAsync, type RemixProgress } from "../remixer-async"
import type { RemixOptions } from "../remix-args"

function hasBin(bin: string): boolean {
  try {
    execSync(`${bin} -version`, { stdio: "ignore" })
    return true
  } catch {
    return false
  }
}

const FFMPEG_OK = hasBin("ffmpeg") && hasBin("ffprobe")

const tmp = mkdtempSync(join(tmpdir(), "rr-ffmpeg-"))
const testVideo = join(tmp, "testsrc.mp4")
const generated: string[] = []

describe.skipIf(!FFMPEG_OK)("FFmpeg integration (real pipeline)", () => {
  beforeAll(() => {
    execFileSync(
      "ffmpeg",
      [
        "-f", "lavfi", "-i", "testsrc=duration=1:size=320x240:rate=10",
        "-f", "lavfi", "-i", "sine=frequency=440:duration=1",
        "-c:v", "libx264", "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-y", testVideo,
      ],
      { timeout: 30_000 },
    )
    if (!existsSync(testVideo)) {
      throw new Error(`beforeAll: la generacion del video de prueba fallo (no existe ${testVideo})`)
    }
  }, 30_000)

  afterAll(() => {
    rmSync(tmp, { recursive: true, force: true })
    for (const f of generated) {
      try { unlinkSync(f) } catch { /* best-effort */ }
    }
  })

  it("getInfo lee metadata correcta del video de prueba", () => {
    const info = getInfo(testVideo)
    expect(info.width).toBe(320)
    expect(info.height).toBe(240)
    expect(info.duration).toBeGreaterThan(0)
  })

  it("remixVideo con aspectRatio 9:16 produce un mp4 valido", async () => {
    const options: RemixOptions = { inputFile: testVideo, aspectRatio: "9:16" }
    const result = await remixVideo(testVideo, options)
    const absOut = join(process.cwd(), "storage", result.outputFile)
    generated.push(absOut)

    expect(existsSync(absOut)).toBe(true)
    expect(statSync(absOut).size).toBeGreaterThan(0)

    const probe = execFileSync(
      "ffprobe",
      ["-v", "error", "-show_entries", "stream=codec_type", "-of", "json", absOut],
      { encoding: "utf-8" },
    )
    const data = JSON.parse(probe) as { streams?: Array<{ codec_type?: string }> }
    expect(data.streams?.some((s) => s.codec_type === "video")).toBe(true)
  })

  it("remixVideo con captions + aspect 1:1 produce un mp4 (path SRT)", async () => {
    const options: RemixOptions = {
      inputFile: testVideo,
      aspectRatio: "1:1",
      captions: "1\n00:00:00,000 --> 00:00:01,000\nHola mundo\n",
      captionStyle: "yellow",
    }
    const result = await remixVideo(testVideo, options)
    const absOut = join(process.cwd(), "storage", result.outputFile)
    generated.push(absOut)

    expect(existsSync(absOut)).toBe(true)
    expect(statSync(absOut).size).toBeGreaterThan(0)
    expect(result.duration).toBeGreaterThan(0)
  })

  it("remixVideoAsync (path produccion) produce mp4 y emite progreso", async () => {
    const options: RemixOptions = { inputFile: testVideo, aspectRatio: "9:16" }
    const stages = new Set<RemixProgress["stage"]>()
    const result = await remixVideoAsync(testVideo, options, (p) => {
      stages.add(p.stage)
    })
    const absOut = join(process.cwd(), "storage", result.outputFile)
    generated.push(absOut)

    expect(existsSync(absOut)).toBe(true)
    expect(statSync(absOut).size).toBeGreaterThan(0)
    expect(stages.has("probe")).toBe(true)
    expect(stages.has("encoding")).toBe(true)
    expect(stages.has("done")).toBe(true)
  })
})
