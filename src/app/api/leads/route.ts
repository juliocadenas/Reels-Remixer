import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const clientId = request.nextUrl.searchParams.get("clientId")
    const status = request.nextUrl.searchParams.get("status")

    const where: Record<string, unknown> = {}
    if (clientId) {
      const client = await prisma.client.findFirstOrThrow({ where: { id: clientId, ownerId: session.user.id } })
      where.clientId = client.id
    }
    if (status) where.status = status

    const leads = await prisma.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 50,
    })

    return NextResponse.json({ leads })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { clientId, source, handle, message, status, metadata } = body

    if (!clientId || !source) {
      return NextResponse.json({ error: "clientId and source are required" }, { status: 400 })
    }

    await prisma.client.findFirstOrThrow({ where: { id: clientId, ownerId: session.user.id } })

    const lead = await prisma.lead.create({
      data: { clientId, source, handle, message, status: status || "new", metadata: metadata || null },
    })

    return NextResponse.json({ lead })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { id, status, metadata } = body

    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 })

    const data: Record<string, string | null> = {}
    if (status) data.status = status
    if (metadata !== undefined) data.metadata = metadata

    const lead = await prisma.lead.update({ where: { id }, data })

    return NextResponse.json({ lead })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
