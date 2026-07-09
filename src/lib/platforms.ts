export type Platform = "youtube" | "instagram" | "tiktok" | "unknown"

export interface VideoMeta {
  platform: Platform
  videoId: string | null
  title?: string
  duration?: number
  thumbnail?: string
  author?: string
}

const patterns: Record<Platform, RegExp[]> = {
  youtube: [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
  ],
  instagram: [
    /(?:instagram\.com\/(?:reel|p|tv)\/)([a-zA-Z0-9_-]+)/,
    /(?:instagram\.com\/stories\/[^/]+\/)([0-9]+)/,
  ],
  tiktok: [
    /(?:tiktok\.com\/@[\w.-]+\/video\/)(\d+)/,
    /(?:vm\.tiktok\.com\/)([\w]+)/,
    /(?:tiktok\.com\/t\/)([\w]+)/,
  ],
  unknown: [],
}

export function detectPlatform(url: string): Platform {
  for (const [platform, regexps] of Object.entries(patterns)) {
    for (const re of regexps) {
      if (re.test(url)) return platform as Platform
    }
  }
  return "unknown"
}

export function extractVideoId(url: string, platform: Platform): string | null {
  const regexps = patterns[platform]
  if (!regexps) return null
  for (const re of regexps) {
    const match = url.match(re)
    if (match?.[1]) return match[1]
  }
  return null
}
