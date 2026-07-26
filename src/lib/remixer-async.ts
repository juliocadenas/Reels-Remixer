import { execFile } from "child_process"
import { randomUUID } from "crypto"
import { mkdir, copyFile, writeFile, unlink } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import type { RemixResult } from "./types"
import type { RemixOptions } from "./remixer"

const UPLOADS_DIR = path.join(process.cwd(), "storage", "uploads")
const OUTPUT_DIR = path.join(process.cwd(), "storage", "remixed")

function execFileAsync(cmd: string, args: string[], timeout = 30000): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { encoding: "utf-8", timeout }, (error, stdout) => {
      if (error) reject(error)
      else resolve(stdout)
    })
  })
}

function getInfo(input: string) {
  return execFileAsync("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration:stream=width,height,codec_type",
    "-of", "json",
    input,
  ]).then((json) => {
    const data = JSON.parse(json)
    const vs = data.streams?.find((s: { codec_type?: string }) => s.codec_type === "video") || {}
    return {
      duration: parseFloat(data.format?.duration || "0"),
      width: parseInt(vs.width || "0"),
      height: parseInt(vs.height || "0"),
    }
  })
}

function capStyle(style: string) {
  const styles: Record<string, string> = {
    white: "FontName=Arial,FontSize=22,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1,MarginV=40",
    yellow: "FontName=Arial,FontSize=22,PrimaryColour=&H0000FFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1,MarginV=40",
    neon: "FontName=Arial,FontSize=24,PrimaryColour=&H00FF00FF,OutlineColour=&H0000FFFF,BorderStyle=1,Outline=2,MarginV=40",
  }
  return styles[style] || styles.white
}

export async function remixVideoAsync(
  absInput: string,
  options: RemixOptions,
  onProgress?: (percent: number) => void,
): Promise<RemixResult> {
  if (!existsSync(OUTPUT_DIR)) await mkdir(OUTPUT_DIR, { recursive: true })
  if (!existsSync(absInput)) throw new Error(`Input not found: ${absInput}`)

  const info = await getInfo(absInput)
  const outId = randomUUID()
  const outName = `remixed-${outId}.mp4`
  const outPath = path.join(OUTPUT_DIR, outName)

  const W = info.width || 1080
  const H = info.height || 1920

  const wm = options.watermarkFile ? path.join(UPLOADS_DIR, path.basename(options.watermarkFile)) : null
  const pip = options.reactionFile ? path.join(UPLOADS_DIR, path.basename(options.reactionFile)) : null
  const music = options.musicFile ? path.join(UPLOADS_DIR, path.basename(options.musicFile)) : null

  const needCaption = options.captions?.trim()
  const needAspect = options.aspectRatio && options.aspectRatio !== "original"
  const needTrim = (options.trimStart ?? 0) > 0 || (options.trimEnd ?? 0) > 0

  const inputArgs: string[] = []
  const vfParts: string[] = []
  const afParts: string[] = []
  let lastV = "0:v"
  let nextIdx = 1

  if (needTrim && (options.trimStart ?? 0) > 0) {
    inputArgs.push("-ss", String(options.trimStart))
  }
  inputArgs.push("-i", absInput)

  if (needTrim) {
    const dur = options.trimEnd ?? 0
    if (dur > 0) {
      vfParts.push(`[0:v]trim=duration=${dur},setpts=PTS-STARTPTS[vT]`)
      lastV = "vT"
    }
  }

  if (needAspect) {
    const t = options.aspectRatio!
    const targets: Record<string, { w: number; h: number }> = {
      "9:16": { w: 1080, h: 1920 },
      "16:9": { w: 1920, h: 1080 },
      "1:1": { w: 1080, h: 1080 },
      "4:5": { w: 1080, h: 1350 },
    }
    const asp = targets[t] || { w: W, h: H }
    const srcR = W / H
    const dstR = asp.w / asp.h

    if (srcR > dstR) {
      const cw = Math.round(H * dstR)
      vfParts.push(`[0:v]crop=${cw}:${H}:${Math.round((W - cw) / 2)}:0,scale=${asp.w}:${asp.h},setsar=1[vA]`)
    } else {
      const ch = Math.round(W / dstR)
      vfParts.push(`[0:v]crop=${W}:${ch}:0:${Math.round((H - ch) / 2)},scale=${asp.w}:${asp.h},setsar=1[vA]`)
    }
    lastV = "vA"
  }

  if (wm && existsSync(wm)) {
    inputArgs.push("-i", wm)
    const m = 16
    const ow = 160
    let p = ""
    switch (options.watermarkPosition ?? "bottom-right") {
      case "top-left": p = `${m}:${m}`; break
      case "top-right": p = `${W - ow - m}:${m}`; break
      case "bottom-left": p = `${m}:${H - ow - m}`; break
      default: p = `${W - ow - m}:${H - ow - m}`
    }
    vfParts.push(`[${lastV}][${nextIdx}:v]overlay=${p}:format=auto,format=yuv420p[vW]`)
    lastV = "vW"
    nextIdx++
  }

  if (pip && existsSync(pip)) {
    inputArgs.push("-i", pip)
    const ps = Math.round(W * (options.pipSize ?? 0.25))
    const ph = Math.round(ps * 1.78)
    const m = 16
    let p = ""
    switch (options.pipPosition ?? "bottom-left") {
      case "top-left": p = `${m}:${m}`; break
      case "top-right": p = `${W - ps - m}:${m}`; break
      case "bottom-left": p = `${m}:${H - ph - m}`; break
      default: p = `${W - ps - m}:${H - ph - m}`
    }
    vfParts.push(`[${nextIdx}:v]scale=${ps}:${ph}[pip]`)
    nextIdx++
    vfParts.push(`[${lastV}][pip]overlay=${p}:format=auto,format=yuv420p[vP]`)
    lastV = "vP"
  }

  const srtFile = path.join(OUTPUT_DIR, `${outId}.srt`)
  if (needCaption) {
    await writeFile(srtFile, options.captions!, "utf-8")
    const escSrt = srtFile.replace(/\\/g, "/").replace(/:/g, "\\:")
    vfParts.push(`[${lastV}]subtitles=${escSrt}:force_style='${capStyle(options.captionStyle || "white")}'[vC]`)
    lastV = "vC"
  }

  let audioMap = "0:a?"
  if (music && existsSync(music)) {
    const musicEsc = music.replace(/\\/g, "/").replace(/:/g, "\\:")
    const vol = ((options.musicVolume ?? 30) / 100).toFixed(2)
    afParts.push(`amovie=${musicEsc}:loop=0[bg]`)
    afParts.push(`[0:a?][bg]amix=inputs=2:duration=first:weights=1 ${vol}[aout]`)
    audioMap = "[aout]"
  }

  let filterComplex = ""
  if (vfParts.length > 0 || afParts.length > 0) {
    filterComplex = [...vfParts, ...afParts].join(";")
  }

  if (!filterComplex) {
    await copyFile(absInput, outPath)
    return { outputFile: `remixed/${outName}`, duration: info.duration }
  }

  const totalDuration = needTrim && (options.trimEnd ?? 0) > 0
    ? (options.trimEnd ?? 0)
    : info.duration - (options.trimStart ?? 0)

  const ffmpegArgs = [
    "-progress", "pipe:1",
    ...inputArgs,
    "-filter_complex", filterComplex,
    "-map", `[${lastV}]`,
    "-map", audioMap,
    "-c:v", "libx264",
    "-preset", "medium",
    "-crf", "23",
    "-c:a", "aac",
    "-b:a", "128k",
    "-movflags", "+faststart",
    outPath,
  ]

  await new Promise<void>((resolve, reject) => {
    const child = execFile("ffmpeg", ffmpegArgs, { timeout: 300000 }, (error) => {
      if (error) reject(error)
      else resolve()
    })

    if (onProgress && child.stdout) {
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
              onProgress(percent)
            }
          }
        }
      })
    }
  })

  if (needCaption) await unlink(srtFile).catch(() => {})

  return { outputFile: `remixed/${outName}`, duration: info.duration }
}
