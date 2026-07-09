import { execSync } from "child_process"
import { readdirSync } from "fs"
import { detectPlatform, extractVideoId, type Platform, type VideoMeta } from "./platforms"
import type { DownloadResult } from "./types"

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

function getYtdlpJson(url: string) {
  const out = execSync(`yt-dlp --dump-json --no-download "${url}"`, {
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
  const info = getYtdlpJson(url)
  const filename = `${platform}-${videoId}-${Date.now()}.%(ext)s`
  const output = `public/uploads/${filename}`

  execSync(`yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best" -o "${output}" "${url}"`, {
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
  const platform = detectPlatform(url)
  const videoId = extractVideoId(url, platform)

  if (!videoId) {
    throw new Error(`Could not extract video ID from URL for platform: ${platform}`)
  }

  return downloaders[platform](videoId, url)
}
