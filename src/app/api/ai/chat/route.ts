import { NextRequest, NextResponse } from "next/server"
import { gateway } from "@/lib/ai/gateway"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { messages, model, temperature, maxTokens } = body

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "messages array is required" },
        { status: 400 }
      )
    }

    const result = await gateway.complete({
      messages,
      model: model || "openai/gpt-4o-mini",
      temperature: temperature ?? 0.7,
      maxTokens: maxTokens ?? 4096,
    })

    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI chat failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
