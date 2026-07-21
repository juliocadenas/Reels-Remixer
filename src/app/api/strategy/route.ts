import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const clientId = request.nextUrl.searchParams.get("clientId")
    if (!clientId) {
      return NextResponse.json({ error: "clientId is required" }, { status: 400 })
    }

    const strategy = await prisma.strategy.findUnique({
      where: { clientId },
      select: {
        id: true,
        blueprint: true,
        sourceUrls: true,
        createdAt: true,
        updatedAt: true,
        client: { select: { name: true, niche: true } },
      },
    })

    if (!strategy) {
      return NextResponse.json({ strategy: null })
    }

    return NextResponse.json({
      strategy: {
        ...strategy,
        blueprint: JSON.parse(strategy.blueprint),
        sourceUrls: JSON.parse(strategy.sourceUrls),
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load strategy"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
