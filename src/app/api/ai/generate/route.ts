import { NextRequest, NextResponse } from "next/server"
import { gateway } from "@/lib/ai/gateway"
import { buildScriptPrompt } from "@/lib/ai/prompts/script-magnetico"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { prompt, type, model, ...promptInputs } = body

    let systemPrompt = prompt
    if (type === "script" && promptInputs.topic) {
      systemPrompt = buildScriptPrompt({
        topic: promptInputs.topic,
        platform: promptInputs.platform || "instagram",
        niche: promptInputs.niche,
        tone: promptInputs.tone,
        brandVoice: promptInputs.brandVoice,
        targetAudience: promptInputs.targetAudience,
      })
    }

    const result = await gateway.complete({
      messages: [{ role: "user", content: systemPrompt }],
      model: model || "openai/gpt-4o-mini",
      temperature: promptInputs.temperature ?? 0.7,
      maxTokens: promptInputs.maxTokens ?? 4096,
    })

    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI generate failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
