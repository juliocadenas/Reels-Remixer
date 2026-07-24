import { execSync } from "child_process"
import { existsSync } from "fs"
import { detectPlatform, extractVideoId, type Platform } from "./platforms"

export function getVideoDimensions(videoPath: string): { width: number; height: number } {
  if (!existsSync(videoPath)) return { width: 1080, height: 1920 }

  const json = execSync(
    `ffprobe -v error -show_entries stream=width,height,codec_type -of json "${videoPath}"`,
    { encoding: "utf-8", timeout: 10000 }
  )

  const data = JSON.parse(json)
  const vs = data.streams?.find((s: { codec_type?: string }) => s.codec_type === "video") || {}

  return {
    width: parseInt(vs.width || "0"),
    height: parseInt(vs.height || "0"),
  }
}

export function getVideoInfo(videoPath: string): { duration: number; width: number; height: number } {
  const dims = getVideoDimensions(videoPath)

  const json = execSync(
    `ffprobe -v error -show_entries format=duration -of json "${videoPath}"`,
    { encoding: "utf-8", timeout: 10000 }
  )

  const data = JSON.parse(json)
  return {
    duration: parseFloat(data.format?.duration || "0"),
    ...dims,
  }
}

export function buildFilterGraph(vfParts: string[], afParts: string[]): string {
  return [...vfParts, ...afParts].join(";")
}

export function resolveAssetPath(basePath: string, asset: string | null): string | null {
  if (!asset) return null
  return basePath ? `${basePath}/${asset}` : asset
}

export function normalizePlatform(platform: string): Platform {
  const normalized = platform.toLowerCase()
  if (["youtube", "yt"].some((p) => normalized.includes(p))) return "youtube"
  if (["instagram", "ig", "insta"].some((p) => normalized.includes(p))) return "instagram"
  if (["tiktok", "tt"].some((p) => normalized.includes(p))) return "tiktok"
  return "unknown" as Platform
}

export { detectPlatform, extractVideoId }
