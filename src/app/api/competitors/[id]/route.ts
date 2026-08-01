import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const competitor = await prisma.competitor.findUnique({
      where: { id },
      include: { client: { select: { ownerId: true, name: true, slug: true } } },
    })

    if (!competitor || competitor.client.ownerId !== session.user.id) {
      return NextResponse.json({ error: "Competitor not found" }, { status: 404 })
    }

    return NextResponse.json({
      competitor: {
        id: competitor.id,
        handle: competitor.handle,
        platform: competitor.platform,
        lastSync: competitor.lastSync,
        snapshot: competitor.snapshot ? JSON.parse(competitor.snapshot) : null,
        clientId: competitor.clientId,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch competitor"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const existing = await prisma.competitor.findUnique({
      where: { id },
      include: { client: { select: { ownerId: true } } },
    })

    if (!existing || existing.client.ownerId !== session.user.id) {
      return NextResponse.json({ error: "Competitor not found" }, { status: 404 })
    }

    const body = await request.json()
    const data: Record<string, unknown> = {}

    if (typeof body.handle === "string") data.handle = body.handle
    if (typeof body.platform === "string") data.platform = body.platform
    if (body.snapshot !== undefined) {
      data.snapshot = body.snapshot === null ? null : JSON.stringify(body.snapshot)
      data.lastSync = new Date()
    }

    const updated = await prisma.competitor.update({
      where: { id },
      data,
    })

    return NextResponse.json({
      competitor: {
        ...updated,
        snapshot: updated.snapshot ? JSON.parse(updated.snapshot) : null,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update competitor"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const existing = await prisma.competitor.findUnique({
      where: { id },
      include: { client: { select: { ownerId: true } } },
    })

    if (!existing || existing.client.ownerId !== session.user.id) {
      return NextResponse.json({ error: "Competitor not found" }, { status: 404 })
    }

    await prisma.competitor.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete competitor"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
