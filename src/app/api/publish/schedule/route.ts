import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { slotId, scheduledAt } = body

    if (!slotId) return NextResponse.json({ error: "slotId is required" }, { status: 400 })

    const slot = await prisma.contentSlot.findUnique({
      where: { id: slotId },
      select: { clientId: true, status: true, approvalStatus: true },
    })
    if (!slot) return NextResponse.json({ error: "Slot not found" }, { status: 404 })

    if (slot.approvalStatus !== "approved") {
      return NextResponse.json(
        { error: "Slot must be approved before scheduling" },
        { status: 400 }
      )
    }

    const updated = await prisma.contentSlot.update({
      where: { id: slotId },
      data: {
        status: "scheduled",
        ...(scheduledAt ? { scheduledAt: new Date(scheduledAt) } : {}),
      },
    })

    return NextResponse.json({ slot: updated })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Schedule failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
