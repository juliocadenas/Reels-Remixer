import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"
import { abTestWinnerSchema } from "@/lib/schemas"

/**
 * Marca una variante como ganadora (isWinner=true).
 * Pone isWinner=false en las demás del mismo slot.
 * Opcionalmente guarda el contenido como copy del slot (body.applyToSlot=true).
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ slotId: string }> },
) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { slotId } = await params
    const body = await request.json()
    const parsed = abTestWinnerSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      )
    }
    const { variantId } = parsed.data
    const applyToSlot = body.applyToSlot === true

    const slot = await prisma.contentSlot.findFirst({
      where: { id: slotId },
      include: { client: { select: { ownerId: true } } },
    })
    if (!slot || slot.client.ownerId !== session.user.id) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 })
    }

    const variant = await prisma.copyVariant.findFirst({
      where: { id: variantId, slotId },
    })
    if (!variant) {
      return NextResponse.json({ error: "Variant not found" }, { status: 404 })
    }

    // Transacción: marcar todas las demás como no-winner y esta como winner
    await prisma.$transaction([
      prisma.copyVariant.updateMany({
        where: { slotId, isWinner: true },
        data: { isWinner: false },
      }),
      prisma.copyVariant.update({
        where: { id: variantId },
        data: { isWinner: true },
      }),
    ])

    if (applyToSlot) {
      await prisma.contentSlot.update({
        where: { id: slotId },
        data: { copy: variant.content, abVariant: variant.variant },
      })
    }

    return NextResponse.json({ winner: { ...variant, isWinner: true }, appliedToSlot: applyToSlot })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to mark winner"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(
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

    // Solo borrar variantes no publicadas
    const result = await prisma.copyVariant.deleteMany({
      where: { slotId, postedAt: null },
    })

    return NextResponse.json({ deleted: result.count })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to clear variants"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
