import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"
import { clientUpdateSchema } from "@/lib/schemas"
import { generateClientSlug } from "@/lib/client-utils"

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
    const client = await prisma.client.findFirst({
      where: { id, ownerId: session.user.id },
      select: {
        id: true,
        name: true,
        slug: true,
        niche: true,
        status: true,
        brandKit: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    return NextResponse.json({
      client: {
        ...client,
        brandKit: client.brandKit ? JSON.parse(client.brandKit) : null,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load client"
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
    const existing = await prisma.client.findFirst({
      where: { id, ownerId: session.user.id },
      select: { id: true, name: true, slug: true },
    })

    if (!existing) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    const body = await request.json()
    const parsed = clientUpdateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      )
    }

    const { name, niche, brandKit, status } = parsed.data
    const data: Record<string, unknown> = {}

    if (name !== undefined && name !== existing.name) {
      data.name = name
      data.slug = await generateClientSlug(name, session.user.id, existing.id)
    }
    if (niche !== undefined) data.niche = niche
    if (brandKit !== undefined) data.brandKit = brandKit === null ? null : JSON.stringify(brandKit)
    if (status !== undefined) data.status = status

    const updated = await prisma.client.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        slug: true,
        niche: true,
        status: true,
        brandKit: true,
      },
    })

    return NextResponse.json({
      client: {
        ...updated,
        brandKit: updated.brandKit ? JSON.parse(updated.brandKit) : null,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update client"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const query = request.nextUrl.searchParams
    const hard = query.get("hard") === "1"

    const existing = await prisma.client.findFirst({
      where: { id, ownerId: session.user.id },
      select: { id: true },
    })

    if (!existing) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    if (hard) {
      await prisma.client.delete({ where: { id } })
    } else {
      await prisma.client.update({
        where: { id },
        data: { status: "archived" },
      })
    }

    return NextResponse.json({ success: true, hard })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete client"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
