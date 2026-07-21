import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/auth"
import { gateway } from "@/lib/ai/gateway"
import { buildPlannerPrompt } from "@/lib/ai/prompts/weekly-planner"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { clientId, model } = body

    if (!clientId) return NextResponse.json({ error: "clientId is required" }, { status: 400 })

    const client = await prisma.client.findFirst({
      where: { id: clientId, ownerId: session.user.id },
      include: {
        strategy: { select: { id: true, blueprint: true } },
        socialAccounts: { select: { platform: true } },
      },
    })
    if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 })

    const blueprint = client.strategy?.blueprint ? JSON.parse(client.strategy.blueprint) : null
    const brandKit = client.brandKit ? JSON.parse(client.brandKit) : {}

    const prompt = buildPlannerPrompt({
      clientName: client.name,
      niche: client.niche || "general",
      pillars: blueprint?.pillars?.map((p: { name: string }) => p.name) || ["Educativo", "Inspiracional", "Promocional"],
      tone: blueprint?.tone || brandKit?.tone || "profesional",
      season: body.season,
      goals: blueprint?.gaps || [],
    })

    const result = await gateway.complete({
      messages: [
        {
          role: "system",
          content: `Eres un planner de contenido experto. Genera un plan semanal adaptado al cliente. 
Brand Kit: ${JSON.stringify(brandKit)}`,
        },
        { role: "user", content: prompt },
      ],
      model: model || "ollama/llama3.1:70b",
      temperature: 0.8,
      maxTokens: 4096,
    })

    let plan
    try {
      plan = JSON.parse(result.content)
    } catch {
      plan = {
        week: Array.from({ length: 7 }, (_, i) => ({
          day: ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"][i],
          pillar: blueprint?.pillars?.[i % 3]?.name || "General",
          format: ["reel", "carrusel", "story", "post"][i % 4],
          platforms: ["instagram", "tiktok"],
          hook: result.content.slice(0, 100),
          scriptIdea: "",
          visualIdea: "",
          cta: "Comparte este contenido",
        })),
        totalPosts: 7,
        estimatedTimeMinutes: 60,
      }
    }

    // Save slots to DB
    const today = new Date()
    const dayOfWeek = today.getDay()
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    const monday = new Date(today)
    monday.setDate(today.getDate() + mondayOffset)

    const dayMap: Record<string, number> = {
      lunes: 0, martes: 1, miercoles: 2, jueves: 3, viernes: 4, sabado: 5, domingo: 6,
    }

    const existingSlots = await prisma.contentSlot.findMany({
      where: { clientId, status: { not: "published" } },
      select: { id: true },
    })
    if (existingSlots.length > 0) {
      await prisma.contentSlot.deleteMany({
        where: { id: { in: existingSlots.map((s) => s.id) } },
      })
    }

    for (const day of plan.week) {
      const dayIndex = dayMap[day.day?.toLowerCase()] ?? 0
      const slotDate = new Date(monday)
      slotDate.setDate(monday.getDate() + dayIndex)
      slotDate.setHours(10, 0, 0, 0)

      await prisma.contentSlot.create({
        data: {
          clientId,
          strategyId: client.strategy?.id || null,
          scheduledAt: slotDate,
          platform: day.platforms?.[0] || "instagram",
          contentType: day.format || "reel",
          script: day.scriptIdea || "",
          copy: day.hook || "",
          visualPrompt: day.visualIdea || "",
          status: "planned",
        },
      })
    }

    const slots = await prisma.contentSlot.findMany({
      where: { clientId },
      orderBy: { scheduledAt: "asc" },
    })

    return NextResponse.json({
      plan,
      slots,
      provider: result.provider,
      model: result.model,
      weekStart: monday.toISOString(),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Plan generation failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
