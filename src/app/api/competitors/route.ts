import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const clientId = request.nextUrl.searchParams.get("clientId")
    const where: Record<string, unknown> = {}
    if (clientId) {
      const client = await prisma.client.findFirstOrThrow({ where: { id: clientId, ownerId: session.user.id } })
      where.clientId = client.id
    }

    const competitors = await prisma.competitor.findMany({ where, orderBy: { createdAt: "desc" } })
    return NextResponse.json({ competitors })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { clientId, handle, platform, snapshot } = body

    if (!clientId || !handle) {
      return NextResponse.json({ error: "clientId and handle are required" }, { status: 400 })
    }

    await prisma.client.findFirstOrThrow({ where: { id: clientId, ownerId: session.user.id } })

    const competitor = await prisma.competitor.create({
      data: { clientId, handle, platform: platform || "instagram", snapshot: snapshot || null },
    })

    return NextResponse.json({ competitor })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
