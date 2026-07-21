import { NextRequest, NextResponse } from "next/server"
import { publishVideo } from "@/lib/publisher"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"
import type { PlatformCredentials } from "@/lib/publishers"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Inicia sesión para publicar" }, { status: 401 })
    }

    const body = await request.json()
    const { remixId, videoPath, copy, platforms } = body

    if (!videoPath || !copy || !platforms?.length) {
      return NextResponse.json(
        { error: "videoPath, copy, and platforms are required" },
        { status: 400 }
      )
    }

    // Obtener credenciales de plataforma guardadas del usuario
    let credentials: PlatformCredentials = {}
    try {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { platformTokens: true },
      })
      if (user?.platformTokens) {
        credentials = JSON.parse(user.platformTokens) as PlatformCredentials
      }
    } catch {
      // Si falla, continuamos sin credenciales de DB (usarán env vars)
      console.warn("[Publish] No se pudieron cargar credenciales del usuario")
    }

    const { results } = await publishVideo({
      videoPath,
      copy,
      platforms,
      credentials,
    })

    // Guardar resultados en DB si tenemos remixId
    if (remixId) {
      await prisma.socialPost.createMany({
        data: results.map((r) => ({
          remixId,
          platform: r.platform,
          status: r.status === "error" ? "error" : "published",
          postUrl: r.postUrl,
          error: r.error,
        })),
      })

      // Determinar el estado general del remix
      const allPublished = results.every((r) => r.status === "published")
      const anyPublished = results.some((r) => r.status === "published")
      const overallStatus = allPublished ? "published" : anyPublished ? "partially_published" : "draft"

      await prisma.remix.update({
        where: { id: remixId },
        data: { status: overallStatus },
      })
    }

    return NextResponse.json({ success: true, results })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Publish failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
