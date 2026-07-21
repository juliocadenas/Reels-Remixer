import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const clientId = request.nextUrl.searchParams.get("clientId")
    if (!clientId) return NextResponse.json({ error: "clientId is required" }, { status: 400 })

    const slots = await prisma.contentSlot.findMany({
      where: { clientId },
      orderBy: { scheduledAt: "asc" },
      include: {
        remix: { select: { id: true, status: true, originalVideo: true } },
      },
    })

    return NextResponse.json({ slots })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load slots"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { slotId, status, script, copy, approvalStatus } = body

    if (!slotId) return NextResponse.json({ error: "slotId is required" }, { status: 400 })

    const slot = await prisma.contentSlot.update({
      where: { id: slotId },
      data: {
        ...(status && { status }),
        ...(script !== undefined && { script }),
        ...(copy !== undefined && { copy }),
        ...(approvalStatus && { approvalStatus }),
      },
    })

    return NextResponse.json({ slot })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update slot"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
