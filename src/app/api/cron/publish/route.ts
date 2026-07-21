import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { publishToPlatforms } from "@/lib/publishers"

/**
 * Internal cron endpoint para publicar slots programados.
 * Se invoca desde Vercel Cron Jobs o systemd timer.
 * Protegido con CRON_SECRET.
 */
export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get("authorization")
    const expectedToken = `Bearer ${process.env.CRON_SECRET}`

    if (process.env.CRON_SECRET && authHeader !== expectedToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const now = new Date()
    const slotsToPublish = await prisma.contentSlot.findMany({
      where: {
        status: "scheduled",
        scheduledAt: { lte: now },
        approvalStatus: "approved",
      },
      include: {
        client: { select: { id: true, name: true } },
        remix: { select: { remixedVideo: true, originalVideo: true } },
      },
    })

    const results: { slotId: string; status: string; error?: string }[] = []

    for (const slot of slotsToPublish) {
      try {
        const videoPath = slot.remix?.remixedVideo || slot.remix?.originalVideo
        if (!videoPath) {
          results.push({ slotId: slot.id, status: "error", error: "No video available" })
          continue
        }

        const publishResult = await publishToPlatforms(
          videoPath,
          slot.copy || slot.script || "",
          [slot.platform],
          {}
        )

        const allPublished = publishResult.every((r) => r.status === "published")
        await prisma.contentSlot.update({
          where: { id: slot.id },
          data: { status: allPublished ? "published" : "error" },
        })

        results.push({
          slotId: slot.id,
          status: allPublished ? "published" : "partial",
        })
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unknown error"
        results.push({ slotId: slot.id, status: "error", error: msg })
      }
    }

    return NextResponse.json({
      processed: slotsToPublish.length,
      results,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Cron publish failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
