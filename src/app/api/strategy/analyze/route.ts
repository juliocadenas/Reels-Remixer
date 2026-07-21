import { NextRequest, NextResponse } from "next/server"
import { gateway } from "@/lib/ai/gateway"
import { getSession } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { handle, platform, model } = body

    if (!handle || !platform) {
      return NextResponse.json({ error: "handle and platform are required" }, { status: 400 })
    }

    const analysisPrompt = `Eres un analista de estrategias de contenido.

Analiza al competidor @${handle} en ${platform} y genera un análisis estructurado.

Basado en conocimiento general del nicho y presencia en redes, infiere:

1. **Pilares de contenido** (3-4 pilares principales que usa)
2. **Frecuencia de publicación** estimada
3. **Tono de voz**
4. **Hooks recurrentes** (5 hooks que repite)
5. **CTAs** que usa
6. **Mix de contenido** (% educativo, inspiracional, promocional, entretenimiento)
7. **Temas principales**
8. **Fortalezas** (3)
9. **Debilidades / Oportunidades** (3 gaps que deja)

Devuelve SOLO JSON:
{
  "handles": { "handle": "@${handle}", "platform": "${platform}" },
  "pillars": [{ "name": "...", "description": "...", "evidence": "..." }],
  "estimatedCadence": "5-7 posts/semana",
  "tone": "...",
  "hooks": ["...", "..."],
  "ctas": ["...", "..."],
  "contentMix": { "educational": 40, "inspirational": 30, "promotional": 20, "entertainment": 10 },
  "topics": ["...", "..."],
  "strengths": ["...", "..."],
  "gaps": ["...", "..."]
}`

    const result = await gateway.complete({
      messages: [{ role: "user", content: analysisPrompt }],
      model: model || "ollama/llama3.1:70b",
      temperature: 0.7,
      maxTokens: 3072,
    })

    let analysis
    try {
      analysis = JSON.parse(result.content)
    } catch {
      analysis = {
        handles: { handle, platform },
        pillars: [],
        estimatedCadence: "No determinado",
        tone: result.content.slice(0, 500),
        hooks: [],
        ctas: [],
        contentMix: {},
        topics: [],
        strengths: [],
        gaps: [],
      }
    }

    return NextResponse.json({
      analysis,
      provider: result.provider,
      model: result.model,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analysis failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
