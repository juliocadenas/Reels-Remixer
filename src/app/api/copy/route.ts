import { NextRequest, NextResponse } from "next/server"
import { getTemplates, applyTemplate, generateRandomCopy } from "@/lib/copy-templates"
import { gateway } from "@/lib/ai/gateway"
import { buildCopyPrompt } from "@/lib/ai/prompts/copy-multiplataforma"

export async function GET(request: NextRequest) {
  const platform = request.nextUrl.searchParams.get("platform") || undefined
  const templates = getTemplates(platform)
  return NextResponse.json({ templates })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { templateId, platform, title, author, duration, model } = body
    const vars = { title, author, platform, duration }

    // Try AI generation first
    const aiEnabled = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY || process.env.OLLAMA_BASE_URL
    if (aiEnabled || templateId === "ai") {
      const prompt = buildCopyPrompt({
        topic: title || "Contenido viral",
        platform: platform || "instagram",
        niche: body.niche,
        tone: body.tone,
        keyPoints: body.keyPoints,
      })

      const result = await gateway.complete({
        messages: [{ role: "user", content: prompt }],
        model: model || "ollama/llama3.1:70b",
        temperature: 0.8,
        maxTokens: 1024,
      })

      try {
        const parsed = JSON.parse(result.content)
        return NextResponse.json({
          copy: parsed.caption || parsed.fullScript || result.content,
          source: "ai",
          provider: result.provider,
          model: result.model,
          usage: result.usage,
        })
      } catch {
        return NextResponse.json({
          copy: result.content,
          source: "ai",
          provider: result.provider,
          model: result.model,
        })
      }
    }

    // Fallback to templates
    if (templateId) {
      const copy = applyTemplate(templateId, vars)
      if (!copy) return NextResponse.json({ error: "Template not found" }, { status: 404 })
      return NextResponse.json({ copy, source: "template" })
    }

    const copy = generateRandomCopy(vars)
    return NextResponse.json({ copy, source: "template-random" })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Copy generation failed"

    // Fallback to random copy on error
    try {
      const body = await request.json()
      const copy = generateRandomCopy({ title: body.title })
      return NextResponse.json({ copy, source: "fallback" })
    } catch {
      return NextResponse.json({ error: message }, { status: 500 })
    }
  }
}
