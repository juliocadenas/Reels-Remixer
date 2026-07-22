import { NextResponse } from "next/server"
import { getPlatform, getBaseUrl, generateState, setStateCookie } from "@/lib/platform-oauth"

export async function GET(_request: Request, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params
  const config = getPlatform(platform)

  if (!config) {
    return NextResponse.json({ error: `Plataforma no soportada: ${platform}` }, { status: 400 })
  }

  if (!config.clientId) {
    return NextResponse.json(
      { error: `${config.name} no está configurado. Faltan credenciales en .env.` },
      { status: 501 }
    )
  }

  const siteUrl = getBaseUrl()
  const state = generateState()
  await setStateCookie(state)

  const callbackUrl = `${siteUrl}${config.callbackPath}`
  const paramsObj = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: callbackUrl,
    state,
    scope: config.scopes.join(" "),
    response_type: "code",
    ...config.extraParams,
  })

  const redirectUrl = `${config.authUrl}?${paramsObj.toString()}`
  return NextResponse.redirect(redirectUrl)
}
