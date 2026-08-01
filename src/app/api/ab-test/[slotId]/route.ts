import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slotId: string }> },
) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { slotId } = await params

    const slot = await prisma.contentSlot.findFirst({
      where: { id: slotId },
      include: { client: { select: { ownerId: true } } },
    })
    if (!slot || slot.client.ownerId !== session.user.id) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 })
    }

    const variants = await prisma.copyVariant.findMany({
      where: { slotId },
      orderBy: { variant: "asc" },
    })

    return NextResponse.json({ variants })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load variants"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
