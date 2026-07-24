import { execFileSync } from "child_process"
import { readdirSync } from "fs"
import { detectPlatform, extractVideoId, type Platform } from "./platforms"
import type { DownloadResult } from "./types"
import { rateLimiters, type RateLimitResult } from "./rate-limiter"

let ytdlMod: typeof import("@distube/ytdl-core") | null = null

async function getYtdl() {
  if (!ytdlMod) {
    const m = await import("@distube/ytdl-core")
    ytdlMod = "default" in m
      ? (m as unknown as { default: typeof import("@distube/ytdl-core") }).default
      : (m as unknown as typeof import("@distube/ytdl-core"))
  }
  return ytdlMod
}

/** Validates that a URL is a safe http/https URL to prevent command injection */
export function validateUrl(url: string): string {
  if (typeof url !== "string" || url.length > 2048) {
    throw new Error("Invalid URL: too long or not a string")
  }

  // Only wrap URL parsing in try/catch — our own validation errors should propagate
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error("Invalid URL format")
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Invalid URL protocol")
  }

  // Block URLs with shell-special characters (defense-in-depth with execFileSync)
  // & is valid in URLs (query separators), ; is blocked as defense-in-depth
  if (/[;`$|<>(){}!#~\n\r]/.test(url)) {
    throw new Error("URL contains invalid characters")
  }

  return parsed.href
}

function getYtdlpJson(url: string) {
  const safeUrl = validateUrl(url)
  const out = execFileSync("yt-dlp", ["--dump-json", "--no-download", safeUrl], {
    encoding: "utf-8",
    timeout: 30000,
    maxBuffer: 1024 * 1024,
  })
  return JSON.parse(out.trim().split("\n")[0]) as {
    id: string
    title: string
    duration?: number
    thumbnail?: string
    uploader?: string
  }
}

function downloadWithYtdlp(url: string, platform: string, videoId: string): DownloadResult {
  const safeUrl = validateUrl(url)
  const info = getYtdlpJson(safeUrl)
  const filename = `${platform}-${videoId}-${Date.now()}.%(ext)s`
  const output = `public/uploads/${filename}`

  execFileSync("yt-dlp", [
    "-f", "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
    "-o", output,
    safeUrl,
  ], {
    timeout: 180000,
    encoding: "utf-8",
    maxBuffer: 50 * 1024 * 1024,
  })

  const files = readdirSync("public/uploads")
  const downloaded = files.find((f) => f.startsWith(`${platform}-${videoId}-`))

  return {
    filePath: downloaded ? `uploads/${downloaded}` : "",
    meta: {
      platform: platform as Platform,
      videoId,
      title: info.title,
      duration: info.duration,
      thumbnail: info.thumbnail,
      author: info.uploader,
    },
  }
}

async function downloadYouTube(videoId: string): Promise<DownloadResult> {
  const ytdl = await getYtdl()
  const info = await ytdl.getInfo(videoId)
  const format = ytdl.chooseFormat(info.formats, {
    quality: "highestvideo",
    filter: "videoandaudio",
  })

  if (!format) throw new Error("No suitable format found for YouTube video")

  const filename = `youtube-${videoId}-${Date.now()}.mp4`
  const filePath = `uploads/${filename}`

  const { pipeline } = await import("stream/promises")
  const { createWriteStream } = await import("fs")

  const response = await fetch(format.url)
  if (!response.ok || !response.body) throw new Error("Failed to download video")

  const writer = createWriteStream(`public/${filePath}`)
  await pipeline(response.body as unknown as NodeJS.ReadableStream, writer)

  const bestThumb = info.videoDetails.thumbnails.sort((a, b) => b.width - a.width)[0]

  return {
    filePath,
    meta: {
      platform: "youtube",
      videoId,
      title: info.videoDetails.title,
      duration: parseInt(info.videoDetails.lengthSeconds, 10),
      thumbnail: bestThumb?.url,
      author: info.videoDetails.author.name,
    },
  }
}

async function downloadInstagram(id: string, url: string): Promise<DownloadResult> {
  return downloadWithYtdlp(url, "instagram", id)
}

async function downloadTikTok(id: string, url: string): Promise<DownloadResult> {
  return downloadWithYtdlp(url, "tiktok", id)
}

async function unknownPlatform(id: string, url: string): Promise<DownloadResult> {
  throw new Error(`Unsupported platform for URL: ${url}`)
}

const downloaders: Record<Platform, (id: string, url: string) => Promise<DownloadResult>> = {
  youtube: (id) => downloadYouTube(id),
  instagram: downloadInstagram,
  tiktok: downloadTikTok,
  unknown: unknownPlatform,
}

export async function downloadFromUrl(url: string): Promise<DownloadResult> {
  // Rate limit the heavy download operations
  const limiter = rateLimiters.download
  
  const result = await limiter.check("127.0.0.1")
  if (!result.success) {
    throw new Error(`Rate limited: ${result.resetIn}s remaining until next request`)
  }

  const platform = detectPlatform(url)
  const videoId = extractVideoId(url, platform)

  if (!videoId) {
    throw new Error(`Could not extract video ID from URL for platform: ${platform}`)
  }

  return downloaders[platform](videoId, url)
}
