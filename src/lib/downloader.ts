import { execFile } from "child_process"
import { readdirSync } from "fs"
import { detectPlatform, extractVideoId, type Platform } from "./platforms"
import type { DownloadResult } from "./types"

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

  // Block URLs with shell-special characters (defense-in-depth with execFile)
  // & is valid in URLs (query separators), ; is blocked as defense-in-depth
  if (/[;`$|<>(){}!#~\n\r]/.test(url)) {
    throw new Error("URL contains invalid characters")
  }

  return parsed.href
}

function execFileAsync(
  cmd: string,
  args: string[],
  timeout: number,
  maxBuffer = 1024 * 1024,
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { encoding: "utf-8", timeout, maxBuffer }, (error, stdout, stderr) => {
      if (error) reject(error)
      else resolve({ stdout, stderr })
    })
  })
}

async function getYtdlpJson(url: string) {
  const safeUrl = validateUrl(url)
  const { stdout } = await execFileAsync("yt-dlp", ["--dump-json", "--no-download", safeUrl], 30000)
  return JSON.parse(stdout.trim().split("\n")[0]) as {
    id: string
    title: string
    duration?: number
    thumbnail?: string
    uploader?: string
  }
}

async function downloadWithYtdlp(
  url: string,
  platform: string,
  videoId: string,
  onProgress?: (percent: number) => void,
): Promise<DownloadResult> {
  const safeUrl = validateUrl(url)
  const info = await getYtdlpJson(safeUrl)
  const filename = `${platform}-${videoId}-${Date.now()}.%(ext)s`
  const output = `storage/uploads/${filename}`

  await new Promise<void>((resolve, reject) => {
    const child = execFile(
      "yt-dlp",
      [
        "-f", "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
        "--newline",
        "-o", output,
        safeUrl,
      ],
      { encoding: "utf-8", timeout: 180000, maxBuffer: 50 * 1024 * 1024 },
      (error) => (error ? reject(error) : resolve()),
    )

    if (onProgress && child.stdout) {
      child.stdout.on("data", (chunk: Buffer) => {
        for (const line of chunk.toString().split("\n")) {
          const match = line.match(/\[download\]\s+(\d+(?:\.\d+)?)%/)
          if (match) onProgress(Math.min(100, parseFloat(match[1])))
        }
      })
    }
  })

  const files = readdirSync("storage/uploads")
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

async function downloadYouTube(videoId: string, url: string, onProgress?: (percent: number) => void): Promise<DownloadResult> {
  return downloadWithYtdlp(url, "youtube", videoId, onProgress)
}

async function downloadInstagram(id: string, url: string, onProgress?: (percent: number) => void): Promise<DownloadResult> {
  return downloadWithYtdlp(url, "instagram", id, onProgress)
}

async function downloadTikTok(id: string, url: string, onProgress?: (percent: number) => void): Promise<DownloadResult> {
  return downloadWithYtdlp(url, "tiktok", id, onProgress)
}

async function unknownPlatform(id: string, url: string): Promise<DownloadResult> {
  throw new Error(`Unsupported platform for URL: ${url}`)
}

const downloaders: Record<Platform, (id: string, url: string, onProgress?: (percent: number) => void) => Promise<DownloadResult>> = {
  youtube: (id, url, onProgress) => downloadYouTube(id, url, onProgress),
  instagram: downloadInstagram,
  tiktok: downloadTikTok,
  unknown: unknownPlatform,
}

export async function downloadFromUrl(
  url: string,
  onProgress?: (percent: number) => void,
): Promise<DownloadResult> {
  const platform = detectPlatform(url)
  const videoId = extractVideoId(url, platform)

  if (!videoId) {
    throw new Error(`Could not extract video ID from URL for platform: ${platform}`)
  }

  return downloaders[platform](videoId, url, onProgress)
}
