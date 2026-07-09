import { NextRequest, NextResponse } from "next/server"
import { getTemplates, applyTemplate, generateAICopy } from "@/lib/copy-templates"

export async function GET(request: NextRequest) {
  const platform = request.nextUrl.searchParams.get("platform") || undefined
  const templates = getTemplates(platform)
  return NextResponse.json({ templates })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { templateId, platform, title, author, duration } = body
    const vars = { title, author, platform, duration }

    if (templateId) {
      const copy = applyTemplate(templateId, vars)
      if (!copy) return NextResponse.json({ error: "Template not found" }, { status: 404 })
      return NextResponse.json({ copy, source: "template" })
    }

    const copy = generateAICopy(vars)
    return NextResponse.json({ copy, source: "ai" })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Copy generation failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
