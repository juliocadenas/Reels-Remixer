import { NextRequest, NextResponse } from "next/server"
import { publishVideo } from "@/lib/publisher"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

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

    const { results } = await publishVideo({ videoPath, copy, platforms })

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
      await prisma.remix.update({
        where: { id: remixId },
        data: { status: "published" },
      })
    }

    return NextResponse.json({ success: true, results })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Publish failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
