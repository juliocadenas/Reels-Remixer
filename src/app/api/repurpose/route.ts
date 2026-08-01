import { NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { gateway } from "@/lib/ai/gateway"
import { prisma } from "@/lib/db"
import {
  buildRepurposePrompt,
  getPlatformStrategy,
  getPlatformFormat,
} from "@/lib/ai/prompts/repurpose"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { content, sourceUrl, sourceType, platforms, clientId } = body

    if (!platforms?.length) return NextResponse.json({ error: "At least one platform required" }, { status: 400 })
    if (!content && !sourceUrl) return NextResponse.json({ error: "Content or sourceUrl required" }, { status: 400 })

    if (clientId) {
      await prisma.client.findFirstOrThrow({
        where: { id: clientId, ownerId: session.user.id },
      })
    }

    const results: Record<string, { copy: string; strategy: string; format: string }> = {}

    const promptTasks = platforms.map(async (platform: string) => {
      const strategy = getPlatformStrategy(platform)
      const prompt = buildRepurposePrompt({
        content,
        sourceUrl,
        sourceType,
        platform,
      })

      const aiResponse = await gateway.complete({
        messages: [
          {
            role: "system",
            content: "Eres un estratega de contenido experto en adaptar contenido entre platas sociales.",
          },
          { role: "user", content: prompt },
        ],
        model: "ollama/llama3.1:70b",
        temperature: 0.7,
      })

      results[platform] = {
        copy: aiResponse.content || "Error generando variante",
        strategy,
        format: getPlatformFormat(platform),
      }
    })

    await Promise.all(promptTasks)

    return NextResponse.json({ results, sourceContent: content || sourceUrl, platforms })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Repurpose failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
