import { NextRequest, NextResponse } from "next/server"
import { gateway } from "@/lib/ai/gateway"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"
import { buildStrategyPrompt } from "@/lib/ai/prompts/strategy-clone"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { clientId, competitorHandle, competitorPlatform, niche, model, analysis } = body

    if (!clientId || !competitorHandle || !competitorPlatform) {
      return NextResponse.json(
        { error: "clientId, competitorHandle, and competitorPlatform are required" },
        { status: 400 }
      )
    }

    // Verify client belongs to user
    const client = await prisma.client.findFirst({
      where: { id: clientId, ownerId: session.user.id },
      select: { id: true, name: true, niche: true, brandKit: true },
    })
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    const brandKit = client.brandKit ? JSON.parse(client.brandKit) : {}
    const analysisSummary = analysis
      ? `\n\nAnálisis previo del competidor:\n${JSON.stringify(analysis, null, 2)}`
      : ""

    const prompt = buildStrategyPrompt({
      competitorHandle,
      competitorPlatform,
      niche: niche || client.niche || "general",
      clientName: client.name,
      clientProducts: [],
    }) + analysisSummary

    const result = await gateway.complete({
      messages: [
        {
          role: "system",
          content: `Eres un estratega de marketing digital. Tu tarea es clonar la estrategia del competidor y adaptarla al cliente.
El Brand Kit del cliente es: ${JSON.stringify(brandKit)}`,
        },
        { role: "user", content: prompt },
      ],
      model: model || "ollama/llama3.1:70b",
      temperature: 0.8,
      maxTokens: 4096,
    })

    let blueprint
    try {
      blueprint = JSON.parse(result.content)
    } catch {
      blueprint = {
        pillars: [],
        cadence: { recommended: 5 },
        tone: "No determinado",
        hooks: [],
        ctas: [],
        contentMix: {},
        topics: [],
        hashtagStrategy: "",
        gaps: [],
        adaptationNotes: result.content.slice(0, 1000),
      }
    }

    // Save to DB (upsert)
    await prisma.strategy.upsert({
      where: { clientId: client.id },
      create: {
        clientId: client.id,
        blueprint: JSON.stringify(blueprint),
        sourceUrls: JSON.stringify([`${competitorPlatform}/${competitorHandle}`]),
      },
      update: {
        blueprint: JSON.stringify(blueprint),
        sourceUrls: JSON.stringify([`${competitorPlatform}/${competitorHandle}`]),
      },
    })

    return NextResponse.json({
      blueprint,
      provider: result.provider,
      model: result.model,
      clientId: client.id,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Strategy clone failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
