import { NextRequest, NextResponse } from "next/server"
import { downloadFromUrl } from "@/lib/downloader"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json()

    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "URL is required" }, { status: 400 })
    }

    const result = await downloadFromUrl(url)

    const session = await getSession()
    if (session) {
      const remix = await prisma.remix.create({
        data: {
          userId: session.user.id,
          sourceUrl: url,
          platform: result.meta.platform,
          title: result.meta.title ?? null,
          thumbnailUrl: result.meta.thumbnail ?? null,
          originalVideo: result.filePath,
        },
      })
      return NextResponse.json({
        success: true,
        remixId: remix.id,
        filePath: result.filePath,
        meta: result.meta,
      })
    }

    return NextResponse.json({
      success: true,
      filePath: result.filePath,
      meta: result.meta,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Download failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
