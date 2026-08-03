import { NextRequest, NextResponse } from "next/server"
import { downloadFromUrl } from "@/lib/downloader"
import { detectPlatform } from "@/lib/platforms"
import { enqueueJob } from "@/lib/job-queue"
import { rateLimiters, getClientIp } from "@/lib/rate-limiter"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"
import { downloadSchema } from "@/lib/schemas"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = downloadSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 })
    }
    const { url } = parsed.data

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

    const session = await getSession()

    // Modo async: encolamos un job de descarga para mostrar progreso vía SSE.
    // Requiere sesión (los jobs están ligados a un usuario).
    if (parsed.data.async && session) {
      const platform = detectPlatform(url)
      const remix = await prisma.remix.create({
        data: {
          userId: session.user.id,
          sourceUrl: url,
          platform,
          status: "downloading",
        },
      })
      const jobId = await enqueueJob("download", session.user.id, {
        url,
        remixId: remix.id,
      })
      return NextResponse.json({
        success: true,
        async: true,
        jobId,
        remixId: remix.id,
      })
    }

    const result = await downloadFromUrl(url)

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
