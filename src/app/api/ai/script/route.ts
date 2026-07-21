import { NextRequest, NextResponse } from "next/server"
import { gateway } from "@/lib/ai/gateway"
import { buildScriptPrompt } from "@/lib/ai/prompts/script-magnetico"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { topic, platform, niche, tone, model, variations = 1 } = body

    if (!topic) {
      return NextResponse.json({ error: "topic is required" }, { status: 400 })
    }

    const prompt = buildScriptPrompt({
      topic,
      platform: platform || "instagram",
      niche,
      tone,
    })

    // Si pide variaciones, generamos en paralelo
    if (variations > 1 && variations <= 5) {
      const promises = Array.from({ length: variations }, (_, i) =>
        gateway.complete({
          messages: [
            { role: "system", content: `Eres un copywriter experto en marketing. Genera la variante ${i + 1} de ${variations}.` },
            { role: "user", content: prompt },
          ],
          model: model || "ollama/llama3.1:70b",
          temperature: 0.9,
          maxTokens: 2048,
        })
      )

      const results = await Promise.all(promises)
      const scripts = results.map((r, i) => {
        try {
          return { id: `variant-${i + 1}`, ...JSON.parse(r.content) }
        } catch {
          return { id: `variant-${i + 1}`, fullScript: r.content, hook: "", body: "", cta: "", hashtags: [] }
        }
      })

      return NextResponse.json({
        scripts,
        provider: results[0].provider,
        model: results[0].model,
      })
    }

    const result = await gateway.complete({
      messages: [{ role: "user", content: prompt }],
      model: model || "ollama/llama3.1:70b",
      temperature: 0.8,
      maxTokens: 2048,
    })

    try {
      const parsed = JSON.parse(result.content)
      return NextResponse.json({
        script: parsed,
        provider: result.provider,
        model: result.model,
      })
    } catch {
      return NextResponse.json({
        script: { fullScript: result.content, hook: "", body: "", cta: "", hashtags: [] },
        provider: result.provider,
        model: result.model,
      })
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Script generation failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
