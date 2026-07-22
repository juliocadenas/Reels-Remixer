import { NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getPlatform, getBaseUrl, verifyState, savePlatformTokens } from "@/lib/platform-oauth"

async function exchangeInstagramCode(config: ReturnType<typeof getPlatform>, code: string): Promise<Record<string, string>> {
  const siteUrl = getBaseUrl()
  const tokenRes = await fetch(config!.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config!.clientId,
      client_secret: config!.clientSecret,
      redirect_uri: `${siteUrl}${config!.callbackPath}`,
      code,
    }),
  })
  const tokenData = await tokenRes.json() as { access_token?: string; error?: { message: string } }
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error?.message || "Error al obtener token de Instagram")
  }

  const igRes = await fetch("https://graph.facebook.com/v22.0/me/accounts", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  })
  const igData = await igRes.json() as { data?: { id: string; instagram_business_account?: { id: string } }[] }
  const page = igData.data?.[0]
  const igUserId = page?.instagram_business_account?.id || ""

  return { access_token: tokenData.access_token, instagramUserId: igUserId }
}

async function exchangeTikTokCode(config: ReturnType<typeof getPlatform>, code: string): Promise<Record<string, string>> {
  const siteUrl = getBaseUrl()
  const tokenRes = await fetch(config!.tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Cache-Control": "no-cache",
    },
    body: new URLSearchParams({
      client_key: config!.clientId,
      client_secret: config!.clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: `${siteUrl}${config!.callbackPath}`,
    }),
  })
  const tokenData = await tokenRes.json() as { access_token?: string; error?: { message: string } }
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error?.message || "Error al obtener token de TikTok")
  }
  return { access_token: tokenData.access_token }
}

async function exchangeYouTubeCode(config: ReturnType<typeof getPlatform>, code: string): Promise<Record<string, string>> {
  const siteUrl = getBaseUrl()
  const tokenRes = await fetch(config!.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config!.clientId,
      client_secret: config!.clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: `${siteUrl}${config!.callbackPath}`,
    }),
  })
  const tokenData = await tokenRes.json() as { access_token?: string; refresh_token?: string; error?: { message: string } }
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error?.message || "Error al obtener token de YouTube")
  }
  return {
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token || "",
    youtubeClientId: config!.clientId,
    youtubeClientSecret: config!.clientSecret,
  }
}

async function exchangeLinkedInCode(config: ReturnType<typeof getPlatform>, code: string): Promise<Record<string, string>> {
  const siteUrl = getBaseUrl()
  const tokenRes = await fetch(config!.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config!.clientId,
      client_secret: config!.clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: `${siteUrl}${config!.callbackPath}`,
    }),
  })
  const tokenData = await tokenRes.json() as { access_token?: string; error?: { message: string } }
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error?.message || "Error al obtener token de LinkedIn")
  }

  const subRes = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  })
  const subData = await subRes.json() as { sub?: string }
  const linkedinUserId = subData.sub || ""

  return { access_token: tokenData.access_token, linkedinUserId }
}

const exchangeHandlers: Record<string, (config: ReturnType<typeof getPlatform>, code: string) => Promise<Record<string, string>>> = {
  instagram: exchangeInstagramCode,
  tiktok: exchangeTikTokCode,
  youtube: exchangeYouTubeCode,
  linkedin: exchangeLinkedInCode,
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params
  const config = getPlatform(platform)

  if (!config) {
    return NextResponse.redirect(new URL("/settings?error=platform_not_found", getBaseUrl()))
  }

  const url = new URL(request.url)
  const code = url.searchParams.get("code") || ""
  const state = url.searchParams.get("state") || ""

  if (!code) {
    const error = url.searchParams.get("error") || "unknown"
    return NextResponse.redirect(new URL(`/settings?error=auth_denied&platform=${platform}&provider_error=${error}`, getBaseUrl()))
  }

  const stateOk = await verifyState(state)
  if (!stateOk) {
    return NextResponse.redirect(new URL("/settings?error=invalid_state", getBaseUrl()))
  }

  try {
    const handler = exchangeHandlers[platform]
    if (!handler) {
      return NextResponse.redirect(new URL(`/settings?error=no_handler&platform=${platform}`, getBaseUrl()))
    }

    const tokens = await handler(config, code)

    const session = await getSession()
    if (!session) {
      return NextResponse.redirect(new URL(`/login?redirect=/api/auth/platform/${platform}/callback?code=${code}&state=${state}`, getBaseUrl()))
    }

    await savePlatformTokens(session.user.id, platform, tokens)

    return NextResponse.redirect(new URL("/settings?success=connected&platform=" + platform, getBaseUrl()))
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error desconocido"
    console.error(`[OAuth/${platform}] Error:`, msg)
    return NextResponse.redirect(new URL(`/settings?error=token_exchange&platform=${platform}`, getBaseUrl()))
  }
}
