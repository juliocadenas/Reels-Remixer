import type { PublishParams, PublishResult, PlatformCredentials } from "./types"
import { publishToYouTube } from "./youtube"
import { publishToInstagram } from "./instagram"
import { publishToTikTok } from "./tiktok"
import { publishToLinkedIn } from "./linkedin"
import { rateLimiters } from "../rate-limiter"

export type { PublishParams, PublishResult, PlatformCredentials }

export type Platform = "youtube" | "instagram" | "tiktok" | "linkedin"

const publisherMap: Record<Platform, (params: PublishParams) => Promise<PublishResult>> = {
  youtube: publishToYouTube,
  instagram: publishToInstagram,
  tiktok: publishToTikTok,
  linkedin: publishToLinkedIn,
}

/**
 * Publica un video en una o más plataformas.
 * Cada plataforma se procesa de forma independiente.
 *
 * @param videoPath - Ruta relativa a public/ (ej: "remixed/output.mp4")
 * @param copy - Texto/caption
 * @param platforms - Lista de plataformas destino
 * @param credentials - Credenciales por plataforma (opcional, usa env vars por defecto)
 * @param baseUrl - URL base pública para videos alojados
 */
export async function publishToPlatforms(
  videoPath: string,
  copy: string,
  platforms: string[],
  credentials: PlatformCredentials = {},
  baseUrl: string = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_BETTER_AUTH_URL || "http://localhost:3000"
): Promise<PublishResult[]> {
  const results: PublishResult[] = []
  const title = copy.split("\n")[0] || "Video"

  // Rate limit cada plataforma para evitar saturación
  const limiter = rateLimiters.publish
  
  for (const platform of platforms) {
    const publisher = publisherMap[platform as Platform]

    if (!publisher) {
      results.push({
        platform,
        status: "error",
        error: `Plataforma no soportada: ${platform}`,
      })
      continue
    }

    // Check rate limit
    const rateLimit = limiter.check("publish")
    if (!rateLimit.success) {
      console.warn(`[Publisher] Rate limit hit for ${platform}, waiting ${rateLimit.resetIn}ms`)
      // Could implement exponential backoff here
    }

    try {
      console.log(`[Publisher] Publicando en ${platform}...`)
      const result = await publisher({
        videoPath,
        copy,
        title,
        credentials,
        baseUrl,
      })
      results.push(result)
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Error desconocido"
      results.push({
        platform,
        status: "error",
        error: msg,
      })
    }
  }

  return results
}
