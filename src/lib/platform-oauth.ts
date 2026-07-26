import { prisma } from "@/lib/db"
import { cookies } from "next/headers"
import { encryptJSON, decryptJSON } from "@/lib/crypto"

export interface PlatformConfig {
  name: string
  authUrl: string
  tokenUrl: string
  scopes: string[]
  clientId: string
  clientSecret: string
  callbackPath: string
  extraParams?: Record<string, string>
}

export const PLATFORMS: Record<string, PlatformConfig> = {
  instagram: {
    name: "Instagram",
    authUrl: "https://www.facebook.com/v22.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v22.0/oauth/access_token",
    scopes: ["instagram_basic", "instagram_content_publish", "pages_read_engagement"],
    clientId: process.env.INSTAGRAM_CLIENT_ID || "",
    clientSecret: process.env.INSTAGRAM_CLIENT_SECRET || "",
    callbackPath: "/api/auth/platform/instagram/callback",
    extraParams: { config_id: process.env.INSTAGRAM_CONFIG_ID || "" },
  },
  tiktok: {
    name: "TikTok",
    authUrl: "https://www.tiktok.com/v2/auth/authorize/",
    tokenUrl: "https://open.tiktokapis.com/v2/oauth/token/",
    scopes: ["user.info.basic", "video.publish"],
    clientId: process.env.TIKTOK_CLIENT_KEY || "",
    clientSecret: process.env.TIKTOK_CLIENT_SECRET || "",
    callbackPath: "/api/auth/platform/tiktok/callback",
  },
  youtube: {
    name: "YouTube",
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scopes: ["https://www.googleapis.com/auth/youtube.upload"],
    clientId: process.env.YOUTUBE_CLIENT_ID || "",
    clientSecret: process.env.YOUTUBE_CLIENT_SECRET || "",
    callbackPath: "/api/auth/platform/youtube/callback",
    extraParams: { access_type: "offline", prompt: "consent" },
  },
  linkedin: {
    name: "LinkedIn",
    authUrl: "https://www.linkedin.com/oauth/v2/authorization",
    tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
    scopes: ["w_member_social", "r_member_social"],
    clientId: process.env.LINKEDIN_CLIENT_ID || "",
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET || "",
    callbackPath: "/api/auth/platform/linkedin/callback",
  },
}

export function getPlatform(platform: string): PlatformConfig | null {
  return PLATFORMS[platform] || null
}

export function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000"
}

export function generateState(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
}

export async function setStateCookie(state: string) {
  const cookieStore = await cookies()
  cookieStore.set("oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  })
}

export async function verifyState(state: string): Promise<boolean> {
  const cookieStore = await cookies()
  const saved = cookieStore.get("oauth_state")?.value
  cookieStore.delete("oauth_state")
  return saved === state
}

export async function savePlatformTokens(userId: string, platform: string, tokens: Record<string, string>) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { platformTokens: true } })
  const current = user?.platformTokens ? decryptJSON<Record<string, string>>(user.platformTokens) : {}
  current[`${platform}AccessToken`] = tokens.access_token
  if (tokens.refresh_token) current[`${platform}RefreshToken`] = tokens.refresh_token
  if (tokens.instagramUserId) current.instagramUserId = tokens.instagramUserId
  if (tokens.linkedinUserId) current.linkedinUserId = tokens.linkedinUserId
  if (tokens.youtubeClientId) current.youtubeClientId = tokens.youtubeClientId
  if (tokens.youtubeClientSecret) current.youtubeClientSecret = tokens.youtubeClientSecret
  await prisma.user.update({ where: { id: userId }, data: { platformTokens: encryptJSON(current) } })
}

export async function removePlatformTokens(userId: string, platform: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { platformTokens: true } })
  if (!user?.platformTokens) return
  const current = decryptJSON<Record<string, string>>(user.platformTokens)
  const keys = Object.keys(current).filter((k) => k.startsWith(platform))
  for (const key of keys) delete current[key]
  await prisma.user.update({ where: { id: userId }, data: { platformTokens: encryptJSON(current) } })
}

export async function getConnectedPlatforms(userId: string): Promise<{ platform: string; name: string; connected: boolean }[]> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { platformTokens: true } })
  const tokens = user?.platformTokens ? decryptJSON<Record<string, string>>(user.platformTokens) : {}
  const siteUrl = getBaseUrl()
  return Object.entries(PLATFORMS).map(([key, config]) => ({
    platform: key,
    name: config.name,
    connected: !!tokens[`${key}AccessToken`],
    authUrl: `${siteUrl}/api/auth/platform/${key}`,
  }))
}
