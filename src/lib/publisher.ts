import { publishToPlatforms, type PlatformCredentials } from "./publishers"

export interface PublishOptions {
  videoPath: string
  copy: string
  platforms: string[]
  credentials?: PlatformCredentials
}

export interface PublishResult {
  results: { platform: string; status: string; postUrl?: string; error?: string }[]
}

/**
 * Publica un video en las plataformas especificadas.
 *
 * Las credenciales se resuelven en este orden:
 * 1. credentials pasado explícitamente (desde DB del usuario)
 * 2. Variables de entorno (YOUTUBE_*, INSTAGRAM_*, etc.)
 *
 * Si una plataforma no tiene credenciales configuradas,
 * se devuelve un error descriptivo pidiendo al usuario
 * que conecte su cuenta.
 */
export async function publishVideo(options: PublishOptions): Promise<PublishResult> {
  const { videoPath, copy, platforms, credentials = {} } = options

  const results = await publishToPlatforms(videoPath, copy, platforms, credentials)

  return { results }
}
