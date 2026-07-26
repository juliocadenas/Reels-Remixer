import fs from "fs"
import path from "path"
import type { PublishParams, PublishResult } from "./types"

const YOUTUBE_API = "https://www.googleapis.com"

/**
 * Publica un video en YouTube usando la Data API v3 con resumable upload.
 *
 * Usa HTTP plano (fetch) en vez de googleapis para evitar
 * conflictos de tipos entre google-auth-library y googleapis-common.
 *
 * Flujo: Initiate Resumable → Upload Binary → Done
 *
 * @see https://developers.google.com/youtube/v3/guides/using_resumable_upload_protocol
 */
export async function publishToYouTube(params: PublishParams): Promise<PublishResult> {
  const { videoPath, title, copy, credentials } = params

  const clientId = credentials.youtubeClientId || process.env.YOUTUBE_CLIENT_ID
  const clientSecret = credentials.youtubeClientSecret || process.env.YOUTUBE_CLIENT_SECRET
  const refreshToken = credentials.youtubeRefreshToken || process.env.YOUTUBE_REFRESH_TOKEN
  const accessToken = credentials.youtubeAccessToken

  if (!clientId || !clientSecret) {
    return {
      platform: "youtube",
      status: "error",
      error: "YouTube no está configurado. Faltan YOUTUBE_CLIENT_ID o YOUTUBE_CLIENT_SECRET.",
    }
  }

  if (!refreshToken && !accessToken) {
    return {
      platform: "youtube",
      status: "error",
      error: "YouTube requiere autenticación. Conecta tu cuenta de YouTube en Configuración.",
    }
  }

  try {
    // --- Step 0: Obtener access token ---
    let token = accessToken || ""

    if (refreshToken) {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: "refresh_token",
        }),
      })

      if (!tokenRes.ok) {
        const errBody = await tokenRes.text()
        throw new Error(`Error al refrescar token de YouTube: ${errBody}`)
      }

      const tokenData = await tokenRes.json() as { access_token: string }
      token = tokenData.access_token
    }

    if (!token) {
      return {
        platform: "youtube",
        status: "error",
        error: "No se pudo obtener un token de acceso para YouTube.",
      }
    }

    // --- Step 1: Initiate Resumable Upload ---
    const absolutePath = path.resolve(process.cwd(), "storage", videoPath)

    // Security: prevent directory traversal
    if (!absolutePath.startsWith(path.resolve(process.cwd(), "storage"))) {
      return {
        platform: "youtube",
        status: "error",
        error: "Ruta de video inválida.",
      }
    }

    if (!fs.existsSync(absolutePath)) {
      return {
        platform: "youtube",
        status: "error",
        error: `Archivo no encontrado: ${videoPath}`,
      }
    }

    const fileSize = fs.statSync(absolutePath).size
    const videoTitle = (title || copy.split("\n")[0] || "Video sin título").slice(0, 100)
    const description = (copy.length > 5000 ? copy.slice(0, 5000) : copy) || videoTitle

    const metadata = {
      snippet: {
        title: videoTitle,
        description,
        categoryId: "22",
      },
      status: {
        privacyStatus: "private",
        selfDeclaredMadeForKids: false,
      },
    }

    const initRes = await fetch(
      `${YOUTUBE_API}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "X-Upload-Content-Type": "video/mp4",
          "X-Upload-Content-Length": String(fileSize),
        },
        body: JSON.stringify(metadata),
      }
    )

    if (!initRes.ok) {
      const errBody = await initRes.text()
      throw new Error(`Error al iniciar upload en YouTube: ${errBody}`)
    }

    const uploadUrl = initRes.headers.get("Location")
    if (!uploadUrl) {
      throw new Error("YouTube no devolvió URL de upload")
    }

    // --- Step 2: Upload Video Binary ---
    const fileBuffer = fs.readFileSync(absolutePath)

    const uploadRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(fileSize),
      },
      body: fileBuffer,
    })

    if (!uploadRes.ok) {
      const errBody = await uploadRes.text()
      throw new Error(`Error al subir video a YouTube: ${errBody}`)
    }

    const uploadData = await uploadRes.json() as { id?: string }

    if (!uploadData.id) {
      throw new Error("YouTube no devolvió un ID de video después del upload")
    }

    return {
      platform: "youtube",
      status: "published",
      postUrl: `https://www.youtube.com/watch?v=${uploadData.id}`,
      postId: uploadData.id,
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Error desconocido al publicar en YouTube"
    console.error("[YouTube] Error:", msg)
    return {
      platform: "youtube",
      status: "error",
      error: msg,
    }
  }
}
