import path from "path"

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

/**
 * Devuelve un path apto para filtros ffmpeg (subtitles=, amovie=).
 * Relativiza a cwd para evitar el drive-letter colon (C:) que el parser
 * interno del filtro subtitles no soporta en Windows; si no es posible
 * relativizar (otro drive), cae al escape absoluto de escapeFFmpegPath.
 */
function toFFmpegFilterPath(p: string): string {
  const rel = path.relative(process.cwd(), p)
  return escapeFFmpegPath(rel)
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

/** Contexto de filesystem necesario para construir el plan de remix. */
export interface RemixFSContext {
  uploadsDir: string
  outputDir: string
  /** True si el archivo existe en storage. Puede delegar a fs.existsSync. */
  existsSync: (absPath: string) => boolean
  /** Escribe el .srt en disco y devuelve su path absoluto. */
  writeSrt: (absPath: string, content: string) => Promise<void>
  /** Borra el .srt de disco. */
  unlinkSrt: (absPath: string) => Promise<void>
}

export interface RemixPlan {
  /** Flags de cada input (-ss, -i). */
  inputArgs: string[]
  /** Filtro complex (vf + af unidos por ;). */
  filterComplex: string
  /** Stream label al que mappear el video. */
  lastV: string
  /** Stream label al que mappear el audio (0:a? o [aout]). */
  audioMap: string
  /** Path absoluto del archivo de salida. */
  outPath: string
  /** Nombre relativo a servir (para DB). */
  outputFile: string
  /** Path absoluto del SRT (o null si no hay captions). */
  srtFile: string | null
  /** Si true, no hay filtros → copiar sin procesar. */
  noOp: boolean
}

/**
 * Construye el plan de remix completo (filter graph + args) SIN tocar ffmpeg.
 * Puro en cuanto a existsSync — el filesystem se pasa como contexto para testeos.
 */
export function buildRemixPlan(
  options: RemixOptions,
  info: VideoInfo,
  fsContext: RemixFSContext,
  outId: string,
): { plan: RemixPlan; totalDuration: number } {
  const W = info.width || 1080
  const H = info.height || 1920

  const wmName = options.watermarkFile ? path.join(fsContext.uploadsDir, path.basename(options.watermarkFile)) : null
  const pipName = options.reactionFile ? path.join(fsContext.uploadsDir, path.basename(options.reactionFile)) : null
  const musicName = options.musicFile ? path.join(fsContext.uploadsDir, path.basename(options.musicFile)) : null
  const wm = wmName && fsContext.existsSync(wmName) ? wmName : null
  const pip = pipName && fsContext.existsSync(pipName) ? pipName : null
  const music = musicName && fsContext.existsSync(musicName) ? musicName : null

  const needCaption = !!options.captions?.trim()
  const needAspect = options.aspectRatio && options.aspectRatio !== "original"
  const needTrim = (options.trimStart ?? 0) > 0 || (options.trimEnd ?? 0) > 0

  const inputArgs: string[] = []
  const vfParts: string[] = []
  const afParts: string[] = []
  let lastV = "0:v"
  let nextIdx = 1

  // trim: -ss antes del -i (seek rápido)
  if (needTrim && (options.trimStart ?? 0) > 0) {
    inputArgs.push("-ss", String(options.trimStart))
  }
  inputArgs.push("-i", options.inputFile)

  if (needTrim) {
    const dur = options.trimEnd ?? 0
    if (dur > 0) {
      vfParts.push(`[0:v]trim=duration=${dur},setpts=PTS-STARTPTS[vT]`)
      lastV = "vT"
    }
  }

  if (needAspect) {
    const asp = getAspectTarget(options.aspectRatio!)
    if (asp) {
      const f = buildAspectFilter(W, H, asp)
      vfParts.push(f)
      lastV = "vA"
    }
  }

  if (wm) {
    const { filter, label } = buildWatermarkOverlay(W, H, options.watermarkPosition ?? "bottom-right", nextIdx, lastV)
    inputArgs.push("-i", wm)
    vfParts.push(filter)
    lastV = label
    nextIdx++
  }

  if (pip) {
    const { filter, label } = buildPipFilter(
      W, H, options.pipPosition ?? "bottom-left", options.pipSize ?? 25, nextIdx, lastV
    )
    inputArgs.push("-i", pip)
    vfParts.push(filter)
    lastV = label
    nextIdx++
  }

  let srtFile: string | null = null
  if (needCaption) {
    srtFile = path.join(fsContext.outputDir, `${outId}.srt`)
    // NOTE: escritura de SRT es IO — la hace el caller, aquí solo calculamos el path.
    const escSrt = toFFmpegFilterPath(srtFile)
    const { filter, label } = buildCaptionsFilter(escSrt, options.captionStyle || "white", lastV)
    vfParts.push(filter)
    lastV = label
  }

  let audioMap = "0:a?"
  if (music) {
    const { filters, audioMap: am } = buildMusicAudio(toFFmpegFilterPath(music), options.musicVolume ?? 30)
    afParts.push(...filters)
    audioMap = am
  }

  const filterComplex = [...vfParts, ...afParts].join(";")

  const outName = `remixed-${outId}.mp4`
  const outPath = path.join(fsContext.outputDir, outName)

  const totalDuration = needTrim && (options.trimEnd ?? 0) > 0
    ? (options.trimEnd ?? 0)
    : info.duration - (options.trimStart ?? 0)

  return {
    plan: {
      inputArgs,
      filterComplex,
      lastV,
      audioMap,
      outPath,
      outputFile: `remixed/${outName}`,
      srtFile,
      noOp: !filterComplex,
    },
    totalDuration,
  }
}

/**
 * Construye el array completo de argumentos de ffmpeg a partir del plan.
 * Usado por remixer.ts (sync) y remixer-async.ts (async).
 */
export function buildFFmpegArgs(plan: RemixPlan): string[] {
  return [
    ...plan.inputArgs,
    "-filter_complex", plan.filterComplex,
    "-map", `[${plan.lastV}]`,
    "-map", plan.audioMap,
    ...buildEncodingArgs(),
    plan.outPath,
  ]
}

