import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"
import { gateway } from "@/lib/ai/gateway"
import { abTestGenerateSchema } from "@/lib/schemas"
import { buildABTestPrompts } from "@/lib/ai/prompts/ab-test-copy"

async function callLLM(prompt: string, model?: string): Promise<string> {
  const result = await gateway.complete({
    messages: [{ role: "user", content: prompt }],
    model: model || "ollama/llama3.1:70b",
    temperature: 0.85,
    maxTokens: 1024,
  })

  // Intentar parsear JSON del output
  try {
    const parsed = JSON.parse(result.content)
    if (parsed.caption) {
      const hashtags = Array.isArray(parsed.hashtags) ? parsed.hashtags : []
      const captionBody = parsed.caption + (parsed.cta ? `\n\n${parsed.cta}` : "")
      const hashtagBlock = hashtags.length > 0 ? "\n\n" + hashtags.map((h: string) => `#${h.replace(/^#/, "")}`).join(" ") : ""
      return captionBody + hashtagBlock
    }
  } catch {
    // Si no parsea, devolvemos contenido raw
  }

  return result.content
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const parsed = abTestGenerateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      )
    }

    const { slotId, topic, platform, niche, model } = parsed.data

    // Verificar ownership via client.ownerId
    const slot = await prisma.contentSlot.findFirst({
      where: { id: slotId },
      include: { client: { select: { ownerId: true } } },
    })
    if (!slot || slot.client.ownerId !== session.user.id) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 })
    }

    const prompts = buildABTestPrompts({ topic, platform, niche })

    // Generar ambas variantes en paralelo
    const [contentA, contentB] = await Promise.all([
      callLLM(prompts.a, model).catch((e) => `[Error variante A: ${e instanceof Error ? e.message : "unknown"}]`),
      callLLM(prompts.b, model).catch((e) => `[Error variante B: ${e instanceof Error ? e.message : "unknown"}]`),
    ])

    // Borrar variantes previas no publicadas del mismo slot
    await prisma.copyVariant.deleteMany({
      where: { slotId, postedAt: null },
    })

    // Crear ambas variantes
    const [variantA, variantB] = await Promise.all([
      prisma.copyVariant.create({
        data: { slotId, variant: "A", content: contentA },
      }),
      prisma.copyVariant.create({
        data: { slotId, variant: "B", content: contentB },
      }),
    ])

    return NextResponse.json({
      variants: [
        { ...variantA, id: variantA.id, variant: "A", content: contentA },
        { ...variantB, id: variantB.id, variant: "B", content: contentB },
      ],
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "A/B test generation failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
