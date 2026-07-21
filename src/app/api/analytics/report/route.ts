import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const clientId = request.nextUrl.searchParams.get("clientId")
    const type = request.nextUrl.searchParams.get("type") || "weekly"
    if (!clientId) return NextResponse.json({ error: "clientId is required" }, { status: 400 })

    const client = await prisma.client.findFirst({
      where: { id: clientId, ownerId: session.user.id },
      select: {
        name: true,
        niche: true,
        brandKit: true,
        strategy: { select: { blueprint: true } },
        socialAccounts: { select: { platform: true, handle: true, analytics: true } },
        contentSlots: {
          where: { status: "published" },
          orderBy: { scheduledAt: "desc" },
          take: 20,
        },
        reports: { orderBy: { createdAt: "desc" }, take: 5 },
      },
    })
    if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 })

    const analyticsData: Record<string, unknown>[] = []
    for (const account of client.socialAccounts) {
      if (account.analytics) {
        analyticsData.push({ platform: account.platform, handle: account.handle, stats: JSON.parse(account.analytics) })
      }
    }

    const totalPublished = client.contentSlots.length

    const report = {
      generatedAt: new Date().toISOString(),
      type,
      client: client.name,
      niche: client.niche,
      period: {
        start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        end: new Date().toISOString(),
      },
      summary: {
        totalPublished,
        totalPosts: totalPublished,
        postsThisPeriod: totalPublished,
      },
      platforms: analyticsData,
      recentPosts: client.contentSlots.map((s) => ({
        id: s.id,
        date: s.scheduledAt,
        platform: s.platform,
        type: s.contentType,
        copy: s.copy?.slice(0, 100),
        status: s.status,
      })),
      previousReports: client.reports.map((r) => ({
        id: r.id,
        type: r.type,
        date: r.createdAt,
      })),
    }

    return NextResponse.json({ report })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Report generation failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
