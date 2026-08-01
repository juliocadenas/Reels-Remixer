import type { RemixOptions } from "./remixer"

export interface VideoInfo {
  duration: number
  width: number
  height: number
}

export interface AspectTarget {
  w: number
  h: number
}

const ASPECT_TARGETS: Record<string, AspectTarget> = {
  "9:16": { w: 1080, h: 1920 },
  "16:9": { w: 1920, h: 1080 },
  "1:1": { w: 1080, h: 1080 },
  "4:5": { w: 1080, h: 1350 },
}

export function getAspectTarget(ratio: string): AspectTarget | null {
  return ASPECT_TARGETS[ratio] ?? null
}

/** Calcula el filtergraph para adaptar WxH al aspect ratio destino (crop + scale + setsar). */
export function buildAspectFilter(W: number, H: number, target: AspectTarget): string {
  const srcR = W / H
  const dstR = target.w / target.h

  if (srcR > dstR) {
    const cw = Math.round(H * dstR)
    return `[0:v]crop=${cw}:${H}:${Math.round((W - cw) / 2)}:0,scale=${target.w}:${target.h},setsar=1[vA]`
  }
  const ch = Math.round(W / dstR)
  return `[0:v]crop=${W}:${ch}:0:${Math.round((H - ch) / 2)},scale=${target.w}:${target.h},setsar=1[vA]`
}

const WATERMARK_MARGIN = 16
const WATERMARK_SIZE = 160

export function buildWatermarkOverlay(
  W: number,
  H: number,
  position: NonNullable<RemixOptions["watermarkPosition"]>,
  inputIdx: number,
  lastV: string,
): { filter: string; label: string } {
  const m = WATERMARK_MARGIN
  const ow = WATERMARK_SIZE
  let p = ""
  switch (position) {
    case "top-left": p = `${m}:${m}`; break
    case "top-right": p = `${W - ow - m}:${m}`; break
    case "bottom-left": p = `${m}:${H - ow - m}`; break
    default: p = `${W - ow - m}:${H - ow - m}`
  }
  return {
    filter: `[${lastV}][${inputIdx}:v]overlay=${p}:format=auto,format=yuv420p[vW]`,
    label: "vW",
  }
}

export function calcPipDimensions(W: number, pipSize: number = 25): { ps: number; ph: number } {
  const ps = Math.round(W * (pipSize / 100))
  const ph = Math.round(ps * 1.78)
  return { ps, ph }
}

export function buildPipFilter(
  W: number,
  H: number,
  position: NonNullable<RemixOptions["pipPosition"]>,
  pipSize: number,
  inputIdx: number,
  lastV: string,
): { filter: string; label: string } {
  const { ps, ph } = calcPipDimensions(W, pipSize)
  const m = WATERMARK_MARGIN
  let p = ""
  switch (position) {
    case "top-left": p = `${m}:${m}`; break
    case "top-right": p = `${W - ps - m}:${m}`; break
    case "bottom-left": p = `${m}:${H - ph - m}`; break
    default: p = `${W - ps - m}:${H - ph - m}`
  }
  return {
    filter: `[${inputIdx}:v]scale=${ps}:${ph}[pip];[${lastV}][pip]overlay=${p}:format=auto,format=yuv420p[vP]`,
    label: "vP",
  }
}

const CAP_STYLES: Record<string, string> = {
  white: "FontName=Arial,FontSize=22,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1,MarginV=40",
  yellow: "FontName=Arial,FontSize=22,PrimaryColour=&H00FFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1,MarginV=40",
  neon: "FontName=Arial,FontSize=24,PrimaryColour=&H00FF00FF,OutlineColour=&H0000FFFF,BorderStyle=1,Outline=2,MarginV=40",
}

export function capStyle(style: string): string {
  return CAP_STYLES[style] || CAP_STYLES.white
}

/** Escapa un path para usar dentro de un filtro ffmpeg (subtitles=, amovie=). */
export function escapeFFmpegPath(p: string): string {
  return p.replace(/\\/g, "/").replace(/:/g, "\\:")
}

export function buildCaptionsFilter(
  escapedSrtPath: string,
  style: NonNullable<RemixOptions["captionStyle"]>,
  lastV: string,
): { filter: string; label: string } {
  return {
    filter: `[${lastV}]subtitles=${escapedSrtPath}:force_style='${capStyle(style)}'[vC]`,
    label: "vC",
  }
}

export function buildMusicAudio(
  escapedMusicPath: string,
  musicVolume: number = 30,
): { filters: string[]; audioMap: string } {
  const vol = (musicVolume / 100).toFixed(2)
  return {
    filters: [
      `amovie=${escapedMusicPath}:loop=0[bg]`,
      `[0:a?][bg]amix=inputs=2:duration=first:weights=1 ${vol}[aout]`,
    ],
    audioMap: "[aout]",
  }
}

/** Determina si las opciones requieren aplicar un filtro (vs solo copiar). */
export function needsRemixFilter(options: RemixOptions): boolean {
  const needAspect = options.aspectRatio && options.aspectRatio !== "original"
  const needTrim = (options.trimStart ?? 0) > 0 || (options.trimEnd ?? 0) > 0
  const needCaption = !!options.captions?.trim()
  const needWatermark = !!options.watermarkFile
  const needPip = !!options.reactionFile
  const needMusic = !!options.musicFile
  return Boolean(needAspect || needTrim || needCaption || needWatermark || needPip || needMusic)
}

/** Args de encoding comunes al final del comando ffmpeg (codec, container, faststart). */
export function buildEncodingArgs(): string[] {
  return [
    "-c:v", "libx264",
    "-preset", "medium",
    "-crf", "23",
    "-c:a", "aac",
    "-b:a", "128k",
    "-movflags", "+faststart",
  ]
}
