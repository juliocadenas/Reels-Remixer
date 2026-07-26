import fs from "fs"
import path from "path"
import type { PublishParams, PublishResult } from "./types"

const TIKTOK_API_BASE = "https://open.tiktokapis.com/v2"

/**
 * Publica un video en TikTok usando la Content Posting API (Direct Post).
 *
 * Flujo: Init → Upload File → Poll Status
 *
 * Prerequisitos:
 * - TikTok Developer App registrada con Content Posting API
 * - Access token con scope video.publish
 * - API Audit para publicación pública
 *
 * @see https://developers.tiktok.com/doc/content-posting-api-reference-direct-post
 */
export async function publishToTikTok(params: PublishParams): Promise<PublishResult> {
  const { videoPath, copy, credentials } = params

  const accessToken = credentials.tiktokAccessToken || process.env.TIKTOK_ACCESS_TOKEN

  if (!accessToken) {
    return {
      platform: "tiktok",
      status: "error",
      error: "TikTok no está configurado. Conecta tu cuenta en Configuración.",
    }
  }

  try {
    const absolutePath = path.resolve(process.cwd(), "storage", videoPath)

    // Security: prevent directory traversal
    if (!absolutePath.startsWith(path.resolve(process.cwd(), "storage"))) {
      return {
        platform: "tiktok",
        status: "error",
        error: "Ruta de video inválida.",
      }
    }

    if (!fs.existsSync(absolutePath)) {
      return {
        platform: "tiktok",
        status: "error",
        error: `Archivo no encontrado: ${videoPath}`,
      }
    }

    const fileSize = fs.statSync(absolutePath).size
    const chunkSize = Math.min(10 * 1024 * 1024, fileSize)
    const totalChunks = Math.ceil(fileSize / chunkSize)

    const title = copy.length > 150 ? copy.slice(0, 147) + "..." : copy

    // --- Step 1: Initialize Direct Post ---
    console.log("[TikTok] Inicializando publicación...")
    const initRes = await fetch(`${TIKTOK_API_BASE}/post/publish/video/init/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        post_info: {
          title,
          privacy_level: "PUBLIC_TO_EVERYONE",
        },
        source_info: {
          source: "FILE_UPLOAD",
          video_size: fileSize,
          chunk_size: chunkSize,
          total_chunk_count: totalChunks,
        },
      }),
    })

    const initData = await initRes.json() as {
      data?: { publish_id: string; upload_url: string }
      error?: { message: string }
    }

    if (!initRes.ok || !initData.data) {
      throw new Error(initData.error?.message || "Error al inicializar upload en TikTok")
    }

    const { publish_id: publishId, upload_url: uploadUrl } = initData.data

    // --- Step 3: Upload Video ---
    console.log("[TikTok] Subiendo video...")
    const fileBuffer = fs.readFileSync(absolutePath)

    const uploadRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(fileSize),
        "Content-Range": `bytes 0-${fileSize - 1}/${fileSize}`,
      },
      body: fileBuffer,
    })

    if (!uploadRes.ok) {
      const uploadError = await uploadRes.text()
      throw new Error(`Error al subir video a TikTok: ${uploadError}`)
    }

    // --- Step 4: Poll for completion ---
    console.log("[TikTok] Esperando confirmación de publicación...")
    let published = false
    const maxAttempts = 20
    let attempts = 0

    while (!published && attempts < maxAttempts) {
      await new Promise((r) => setTimeout(r, 3000))

      const statusRes = await fetch(`${TIKTOK_API_BASE}/post/publish/status/fetch/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({ publish_id: publishId }),
      })

      const statusData = await statusRes.json() as {
        data?: { status: string; post_url?: string }
        error?: { message: string }
      }

      if (!statusRes.ok) {
        throw new Error(statusData.error?.message || "Error al verificar estado en TikTok")
      }

      const status = statusData.data?.status
      if (status === "COMPLETED") {
        published = true
        return {
          platform: "tiktok",
          status: "published",
          postUrl: statusData.data?.post_url || `https://www.tiktok.com/@me/video/${publishId}`,
          postId: publishId,
        }
      } else if (status === "FAILED") {
        throw new Error("TikTok rechazó la publicación del video")
      }

      attempts++
    }

    if (!published) {
      throw new Error("La publicación en TikTok está pendiente. Verifica el estado más tarde.")
    }

    // Fallback (no debería llegar aquí)
    return {
      platform: "tiktok",
      status: "published",
      postId: publishId,
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Error desconocido al publicar en TikTok"
    console.error("[TikTok] Error:", msg)
    return {
      platform: "tiktok",
      status: "error",
      error: msg,
    }
  }
}
