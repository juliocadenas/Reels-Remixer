import path from "path"
import type { PublishParams, PublishResult } from "./types"

const GRAPH_API_VERSION = "v25.0"
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`

/**
 * Publica un video en Instagram Reels usando la Instagram Graph API.
 *
 * Flujo: Create Container → Esperar FINISHED → Publish
 *
 * Prerequisitos:
 * - Instagram Professional account vinculada a Facebook Page
 * - Facebook App registrada con permisos instagram_basic, instagram_content_publish
 * - Long-lived access token (60 días)
 *
 * @see https://developers.facebook.com/docs/instagram-platform/content-publishing
 */
export async function publishToInstagram(params: PublishParams): Promise<PublishResult> {
  const { videoPath, copy, credentials, baseUrl } = params

  const accessToken = credentials.instagramAccessToken || process.env.INSTAGRAM_ACCESS_TOKEN
  const igUserId = credentials.instagramUserId || process.env.INSTAGRAM_USER_ID

  if (!accessToken) {
    return {
      platform: "instagram",
      status: "error",
      error: "Instagram no está configurado. Conecta tu cuenta en Configuración.",
    }
  }

  if (!igUserId) {
    return {
      platform: "instagram",
      status: "error",
      error: "Instagram: Falta el ID de usuario de Instagram Business.",
    }
  }

  try {
    // Security: prevent directory traversal
    const absoluteLocal = path.resolve(process.cwd(), "storage", videoPath)
    if (!absoluteLocal.startsWith(path.resolve(process.cwd(), "storage"))) {
      return {
        platform: "instagram",
        status: "error",
        error: "Ruta de video inválida.",
      }
    }

    // El video debe estar en una URL públicamente accesible
    const cleanVideoPath = videoPath.replace(/^[/\\]+/, "").replace(/\\/g, "/")
    const videoUrl = `${baseUrl.replace(/\/+$/, "")}/${cleanVideoPath}`

    // --- Step 1: Create Media Container ---
    console.log("[Instagram] Creando container de video...")
    const containerRes = await fetch(`${GRAPH_BASE}/${igUserId}/media`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        media_type: "REELS",
        video_url: videoUrl,
        caption: copy.slice(0, 2200), // Instagram max 2200 chars
      }),
    })

    const containerData = await containerRes.json() as { id?: string; error?: { message: string } }

    if (!containerRes.ok || !containerData.id) {
      throw new Error(containerData.error?.message || "Error al crear container en Instagram")
    }

    const containerId = containerData.id

    // --- Step 2: Poll for status ---
    console.log("[Instagram] Esperando procesamiento del video...")
    let status = "PROCESSING"
    const maxAttempts = 30
    let attempts = 0

    while (status === "PROCESSING" && attempts < maxAttempts) {
      await new Promise((r) => setTimeout(r, 2000)) // Esperar 2s entre polls

      const statusRes = await fetch(`${GRAPH_BASE}/${containerId}?fields=status_code`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      const statusData = await statusRes.json() as { status_code?: string; error?: { message: string } }

      if (!statusRes.ok) {
        throw new Error(statusData.error?.message || "Error al verificar estado del container")
      }

      status = statusData.status_code || "UNKNOWN"
      attempts++
    }

    if (status !== "FINISHED") {
      throw new Error(`El video no terminó de procesarse en Instagram. Estado final: ${status}`)
    }

    // --- Step 3: Publish the container ---
    console.log("[Instagram] Publicando container...")
    const publishRes = await fetch(`${GRAPH_BASE}/${igUserId}/media_publish`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        creation_id: containerId,
      }),
    })

    const publishData = await publishRes.json() as { id?: string; error?: { message: string } }

    if (!publishRes.ok || !publishData.id) {
      throw new Error(publishData.error?.message || "Error al publicar el container en Instagram")
    }

    return {
      platform: "instagram",
      status: "published",
      postId: publishData.id,
      postUrl: `https://www.instagram.com/reel/${publishData.id}/`,
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Error desconocido al publicar en Instagram"
    console.error("[Instagram] Error:", msg)
    return {
      platform: "instagram",
      status: "error",
      error: msg,
    }
  }
}
