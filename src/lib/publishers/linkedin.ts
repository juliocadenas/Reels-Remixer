import fs from "fs"
import path from "path"
import type { PublishParams, PublishResult } from "./types"

const LINKEDIN_API = "https://api.linkedin.com"
const LINKEDIN_VERSION = "202606"

/**
 * Publica un video en LinkedIn usando la Videos API.
 *
 * Flujo: Initialize Upload → Upload Parts (4MB chunks) → Finalize → Poll AVAILABLE → Create Post
 *
 * Prerequisitos:
 * - LinkedIn Developer App con producto "Community Management API"
 * - Access token con scope w_member_social o w_organization_social
 *
 * @see https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/videos-api
 */
export async function publishToLinkedIn(params: PublishParams): Promise<PublishResult> {
  const { videoPath, copy, credentials } = params

  const accessToken = credentials.linkedinAccessToken || process.env.LINKEDIN_ACCESS_TOKEN
  const userId = credentials.linkedinUserId || process.env.LINKEDIN_USER_ID

  if (!accessToken) {
    return {
      platform: "linkedin",
      status: "error",
      error: "LinkedIn no está configurado. Conecta tu cuenta en Configuración.",
    }
  }

  if (!userId) {
    return {
      platform: "linkedin",
      status: "error",
      error: "LinkedIn: Falta el ID de usuario o página.",
    }
  }

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "Linkedin-Version": LINKEDIN_VERSION,
    "X-Restli-Protocol-Version": "2.0.0",
    "Content-Type": "application/json",
  }

  try {
    const absolutePath = path.resolve(process.cwd(), "storage", videoPath)

    // Security: prevent directory traversal
    if (!absolutePath.startsWith(path.resolve(process.cwd(), "storage"))) {
      return {
        platform: "linkedin",
        status: "error",
        error: "Ruta de video inválida.",
      }
    }

    const fileSize = fs.statSync(absolutePath).size
    const fileBuffer = fs.readFileSync(absolutePath)

    if (fileSize > 500 * 1024 * 1024) {
      return {
        platform: "linkedin",
        status: "error",
        error: "LinkedIn permite máximo 500MB por video.",
      }
    }

    if (fileSize < 75 * 1024) {
      return {
        platform: "linkedin",
        status: "error",
        error: "LinkedIn requiere mínimo 75KB por video.",
      }
    }

    const owner = userId.startsWith("urn:") ? userId : `urn:li:person:${userId}`

    // --- Step 1: Initialize Upload ---
    console.log("[LinkedIn] Inicializando upload de video...")
    const initRes = await fetch(`${LINKEDIN_API}/rest/videos?action=initializeUpload`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        initializeUploadRequest: {
          owner,
          fileSizeBytes: fileSize,
          uploadThumbnail: false,
        },
      }),
    })

    const initData = await initRes.json() as {
      value?: {
        video: string
        uploadToken: string
        uploadInstructions: { uploadUrl: string; firstByte: number; lastByte: number }[]
      }
      message?: string
    }

    if (!initRes.ok || !initData.value) {
      throw new Error(initData.message || "Error al inicializar upload en LinkedIn")
    }

    const { video: videoUrn, uploadToken, uploadInstructions } = initData.value

    // --- Step 2: Upload Video Parts (4MB chunks) ---
    console.log("[LinkedIn] Subiendo partes del video...")
    const partIds: string[] = []

    for (const instruction of uploadInstructions) {
      const { uploadUrl, firstByte, lastByte } = instruction
      const chunk = fileBuffer.subarray(firstByte, lastByte + 1)

      const partRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Range": `bytes ${firstByte}-${lastByte}/${fileSize}`,
        },
        body: chunk,
      })

      if (!partRes.ok) {
        throw new Error(`Error al subir parte ${firstByte}-${lastByte} en LinkedIn`)
      }

      const etag = partRes.headers.get("etag")
      if (etag) partIds.push(etag)
    }

    if (partIds.length === 0) {
      throw new Error("No se pudieron subir partes del video en LinkedIn")
    }

    // --- Step 3: Finalize Upload ---
    console.log("[LinkedIn] Finalizando upload...")
    const finalizeRes = await fetch(`${LINKEDIN_API}/rest/videos?action=finalizeUpload`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        finalizeUploadRequest: {
          video: videoUrn,
          uploadToken,
          uploadedPartIds: partIds,
        },
      }),
    })

    if (!finalizeRes.ok) {
      const errData = await finalizeRes.text()
      throw new Error(`Error al finalizar upload en LinkedIn: ${errData}`)
    }

    // --- Step 4: Poll for AVAILABLE status ---
    console.log("[LinkedIn] Esperando procesamiento del video...")
    let videoAvailable = false
    const maxAttempts = 30
    let attempts = 0

    while (!videoAvailable && attempts < maxAttempts) {
      await new Promise((r) => setTimeout(r, 2000))

      const statusRes = await fetch(`${LINKEDIN_API}/rest/videos/${encodeURIComponent(videoUrn)}`, {
        headers,
      })
      const statusData = await statusRes.json() as {
        status?: string
        video?: { status?: string }
      }

      const videoStatus = statusData.status || statusData.video?.status
      if (videoStatus === "AVAILABLE") {
        videoAvailable = true
      } else if (videoStatus === "FAILED" || videoStatus === "REJECTED") {
        throw new Error(`LinkedIn rechazó el video. Estado: ${videoStatus}`)
      }

      attempts++
    }

    if (!videoAvailable) {
      throw new Error("El video no se procesó en LinkedIn. Intenta de nuevo más tarde.")
    }

    // --- Step 5: Create Post with Video ---
    console.log("[LinkedIn] Creando post con video...")
    const commentText = copy.length > 3000 ? copy.slice(0, 2997) + "..." : copy

    const postRes = await fetch(`${LINKEDIN_API}/rest/posts`, {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        author: owner,
        lifecycleState: "PUBLISHED",
        visibility: "PUBLIC",
        commentary: commentText,
        content: {
          media: {
            id: videoUrn,
          },
        },
      }),
    })

    if (!postRes.ok) {
      const postErr = await postRes.text()
      throw new Error(`Error al crear post en LinkedIn: ${postErr}`)
    }

    const postId = postRes.headers.get("x-restli-id") || videoUrn

    return {
      platform: "linkedin",
      status: "published",
      postId,
      postUrl: `https://www.linkedin.com/feed/update/${postId}`,
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Error desconocido al publicar en LinkedIn"
    console.error("[LinkedIn] Error:", msg)
    return {
      platform: "linkedin",
      status: "error",
      error: msg,
    }
  }
}
