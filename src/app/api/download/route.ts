import { NextRequest, NextResponse } from "next/server"
import { downloadFromUrl } from "@/lib/downloader"
import { rateLimiters, getClientIp } from "@/lib/rate-limiter"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json()

    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "URL is required" }, { status: 400 })
    }

    // Rate limit: 10 downloads per minute per IP
    const limiter = rateLimiters.download
    const ip = getClientIp(request)
    const limitResult = limiter.check(ip)

    if (!limitResult.success) {
      return NextResponse.json(
        { error: "Too many downloads. Try again in " + limitResult.resetIn + "ms" },
        { status: 429, headers: { "Retry-After": String(limitResult.resetIn) } }
      )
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
