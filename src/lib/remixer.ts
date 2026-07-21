import { execSync } from "child_process"
import { randomUUID } from "crypto"
import { mkdir, copyFile, writeFile, unlink } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import type { RemixResult } from "./types"

const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads")
const OUTPUT_DIR = path.join(process.cwd(), "public", "remixed")

export interface RemixOptions {
  inputFile: string
  watermarkFile?: string | null
  reactionFile?: string | null
  watermarkPosition?: "top-left" | "top-right" | "bottom-left" | "bottom-right"
  pipPosition?: "top-left" | "top-right" | "bottom-left" | "bottom-right"
  pipSize?: number
  musicFile?: string | null
  musicVolume?: number
  captions?: string | null
  captionStyle?: "white" | "yellow" | "neon"
  aspectRatio?: "original" | "9:16" | "16:9" | "1:1" | "4:5"
  trimStart?: number
  trimEnd?: number
}

function exec(cmd: string) {
  return execSync(cmd, { timeout: 300000 }).toString()
}

function getInfo(input: string) {
  const json = exec(
    `ffprobe -v error -show_entries format=duration:stream=width,height,codec_type -of json "${input}"`
  )
  const data = JSON.parse(json)
  const vs = data.streams?.find((s: { codec_type?: string }) => s.codec_type === "video") || {}
  return {
    duration: parseFloat(data.format?.duration || "0"),
    width: parseInt(vs.width || "0"),
    height: parseInt(vs.height || "0"),
  }
}

function capStyle(style: string) {
  const styles: Record<string, string> = {
    white: "FontName=Arial,FontSize=22,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1,MarginV=40",
    yellow: "FontName=Arial,FontSize=22,PrimaryColour=&H0000FFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1,MarginV=40",
    neon: "FontName=Arial,FontSize=24,PrimaryColour=&H00FF00FF,OutlineColour=&H0000FFFF,BorderStyle=1,Outline=2,MarginV=40",
  }
  return styles[style] || styles.white
}

export async function ensureDirectories() {
  if (!existsSync(OUTPUT_DIR)) await mkdir(OUTPUT_DIR, { recursive: true })
}

export async function remixVideo(absInput: string, options: RemixOptions): Promise<RemixResult> {
  await ensureDirectories()
  if (!existsSync(absInput)) throw new Error(`Input not found: ${absInput}`)

  const info = getInfo(absInput)
  const outId = randomUUID()
  const outName = `remixed-${outId}.mp4`
  const outPath = path.join(OUTPUT_DIR, outName)

  const W = info.width || 1080
  const H = info.height || 1920

  // Resolve asset paths
  const wm = options.watermarkFile ? path.join(UPLOADS_DIR, path.basename(options.watermarkFile)) : null
  const pip = options.reactionFile ? path.join(UPLOADS_DIR, path.basename(options.reactionFile)) : null
  const music = options.musicFile ? path.join(UPLOADS_DIR, path.basename(options.musicFile)) : null

  const needCaption = options.captions?.trim()
  const needAspect = options.aspectRatio && options.aspectRatio !== "original"
  const needTrim = (options.trimStart ?? 0) > 0 || (options.trimEnd ?? 0) > 0

  // --- Build filter graph ---
  let inputs = `-i "${absInput}"`
  const vfParts: string[] = []
  const afParts: string[] = []
  let lastV = "0:v"
  let nextIdx = 1

  // Video filters chain
  // 1. Trim
  let trimFilter = ""
  if (needTrim) {
    const ss = options.trimStart ?? 0
    const dur = options.trimEnd ?? 0
    if (ss > 0) {
      // Use seek before input for efficiency, keep original input reference
      inputs = `-ss ${ss} -i "${absInput}"`
    }
    if (dur > 0) {
      trimFilter = `,trim=duration=${dur},setpts=PTS-STARTPTS`
    }
  }

  // 2. Aspect ratio (crop)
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
      vfParts.push(`[0:v]crop=${cw}:${H}:${Math.round((W - cw) / 2)}:0,scale=${asp.w}:${asp.h}${trimFilter},setsar=1[vA]`)
    } else {
      const ch = Math.round(W / dstR)
      vfParts.push(`[0:v]crop=${W}:${ch}:0:${Math.round((H - ch) / 2)},scale=${asp.w}:${asp.h}${trimFilter},setsar=1[vA]`)
    }
    lastV = "vA"
  } else if (needTrim) {
    // trimFilter starts with a comma, so substring(1) removes it
    const trimPart = trimFilter ? trimFilter.substring(1) : "trim=0,setpts=PTS-STARTPTS"
    vfParts.push(`[0:v]${trimPart}[vA]`)
    lastV = "vA"
  }

  // 3. Watermark
  if (wm && existsSync(wm)) {
    inputs += ` -i "${wm}"`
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

  // 4. PIP reaction
  if (pip && existsSync(pip)) {
    inputs += ` -i "${pip}"`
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

  // 5. Captions (SRT)
  const srtFile = path.join(OUTPUT_DIR, `${outId}.srt`)
  if (needCaption) {
    await writeFile(srtFile, options.captions!, "utf-8")
    const escSrt = srtFile.replace(/\\/g, "/").replace(/:/g, "\\:")
    vfParts.push(`[${lastV}]subtitles=${escSrt}:force_style='${capStyle(options.captionStyle || "white")}'[vC]`)
    lastV = "vC"
  }

  // Audio: mix original with music
  let audioMap = "0:a?"
  if (music && existsSync(music)) {
    const musicEsc = music.replace(/\\/g, "/").replace(/:/g, "\\:")
    const vol = ((options.musicVolume ?? 30) / 100).toFixed(2)
    afParts.push(`amovie=${musicEsc}:loop=0[bg]`)
    afParts.push(`[0:a?][bg]amix=inputs=2:duration=first:weights=1 ${vol}[aout]`)
    audioMap = "[aout]"
  }

  // Build full filter
  let filterComplex = ""
  if (vfParts.length > 0 || afParts.length > 0) {
    filterComplex = [...vfParts, ...afParts].join(";")
  }

  // --- Execute ---
  if (!filterComplex) {
    await copyFile(absInput, outPath)
    return { outputFile: `remixed/${outName}`, duration: info.duration }
  }

  let cmd = `ffmpeg ${inputs} -filter_complex "${filterComplex}"`
  cmd += ` -map "[${lastV}]"`
  cmd += ` -map ${audioMap}`
  cmd += ` -c:v libx264 -preset medium -crf 23`
  cmd += ` -c:a aac -b:a 128k`
  cmd += ` -movflags +faststart`
  cmd += ` "${outPath}"`

  exec(cmd)

  if (needCaption) await unlink(srtFile).catch(() => {})

  return { outputFile: `remixed/${outName}`, duration: info.duration }
}
