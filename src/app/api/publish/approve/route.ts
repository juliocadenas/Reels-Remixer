import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { slotId, approved } = body

    if (!slotId) return NextResponse.json({ error: "slotId is required" }, { status: 400 })

    const updated = await prisma.contentSlot.update({
      where: { id: slotId },
      data: {
        approvalStatus: approved ? "approved" : "rejected",
        approvedBy: approved ? session.user.id : null,
        approvedAt: approved ? new Date() : null,
      },
    })

    return NextResponse.json({ slot: updated })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Approval failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
