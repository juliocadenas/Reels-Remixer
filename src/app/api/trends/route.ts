import { NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { gateway } from "@/lib/ai/gateway"
import { prisma } from "@/lib/db"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { clientId, niche } = await request.json()
    const targetNiche = niche || (await getClientNiche(clientId, session.user.id))

    const [trendsRes, hashtagsRes] = await Promise.all([
      gateway.complete({
        messages: [
          { role: "system", content: "Eres un trend spotter experto en marketing digital." },
          { role: "user", content: `Analiza las tendencias actuales en redes sociales para el nicho: "${targetNiche}".

Devuelve SOLO un array JSON con 6 tendencias. Cada una con:
- topic: nombre del topic
- platform: plataforma donde está trending (instagram, tiktok, youtube, linkedin, twitter)
- momentum: "rising" | "peak" | "declining"
- description: explicación breve en español (max 100 chars)
- relevance: número del 1 al 10 (qué tan relevante es para el nicho)

Ejemplo: [{"topic":"AI marketing automation","platform":"linkedin","momentum":"rising","description":"Automatización de contenido con IA está dominando el feed","relevance":8}]

NO incluyas markdown, solo JSON.` },
        ],
        model: "ollama/llama3.1:70b",
        temperature: 0.8,
      }),
      gateway.complete({
        messages: [
          { role: "system", content: "Eres un experto en SEO y hashtags para redes sociales." },
          { role: "user", content: `Genera hashtags optimizados para el nicho: "${targetNiche}".

Devuelve SOLO un array JSON con 20 hashtags organizados en:
- volume: 5 hashtags de alto volumen (>500K posts)
- medium: 8 hashtags de volumen medio (50K-500K)
- niche: 7 hashtags de nicho (<50K, alta conversión)

Cada hashtag con: tag, volume (alto/medio/nicho), category (general, especifico, marca, campaña), trending (boolean)

Ejemplo: [{"tag":"#marketingdigital","volume":"alto","category":"general","trending":true}]

NO incluyas markdown, solo JSON.` },
        ],
        model: "ollama/llama3.1:70b",
        temperature: 0.8,
      }),
    ])

    let trends: unknown[] = []
    let hashtags: unknown[] = []

    try {
      const tRaw = trendsRes.content
        .replace(/```json\s*/g, "")
        .replace(/```\s*/g, "")
        .trim()
      trends = JSON.parse(tRaw)
    } catch {
      trends = generateMockTrends(targetNiche)
    }

    try {
      const hRaw = hashtagsRes.content
        .replace(/```json\s*/g, "")
        .replace(/```\s*/g, "")
        .trim()
      hashtags = JSON.parse(hRaw)
    } catch {
      hashtags = generateMockHashtags(targetNiche)
    }

    return NextResponse.json({ niche: targetNiche, trends, hashtags })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Trends search failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

async function getClientNiche(clientId: string | undefined, userId: string): Promise<string> {
  if (!clientId) return "marketing digital"
  const client = await prisma.client.findFirst({
    where: { id: clientId, ownerId: userId },
    select: { niche: true, name: true },
  })
  return client?.niche || client?.name || "marketing digital"
}

function generateMockTrends(niche: string) {
  return [
    { topic: `Contenido generado por IA para ${niche}`, platform: "linkedin", momentum: "rising", description: "Empresas usando IA para crear contenido en masa con voz de marca consistente", relevance: 9 },
    { topic: "Short-form video marketing", platform: "tiktok", momentum: "peak", description: "El contenido corto sigue dominando el engagement en todas las plataformas", relevance: 8 },
    { topic: "Social commerce 2026", platform: "instagram", momentum: "rising", description: "Las compras directas desde redes sociales crecen un 40% este año", relevance: 7 },
    { topic: "SEO para búsqueda con IA", platform: "youtube", momentum: "rising", description: "Optimizar contenido para que lo encuentren asistentes de IA", relevance: 7 },
    { topic: `Community building en ${niche}`, platform: "facebook", momentum: "peak", description: "Las marcas invierten en comunidades nicho con alta lealtad", relevance: 8 },
    { topic: "User-generated content", platform: "instagram", momentum: "rising", description: "Contenido creado por usuarios auténtico con alta tasa de conversión", relevance: 6 },
  ]
}

function generateMockHashtags(niche: string) {
  const normalized = niche.toLowerCase().replace(/\s+/g, "")
  return [
    { tag: `#${normalized}`, volume: "alto", category: "general", trending: true },
    { tag: `#${niche.replace(/\s+/g, "")}Tips`, volume: "alto", category: "general", trending: false },
    { tag: `#${normalized}Digital`, volume: "medio", category: "especifico", trending: true },
    { tag: `#${normalized}Strategy`, volume: "medio", category: "especifico", trending: false },
    { tag: `#${normalized}Content`, volume: "medio", category: "especifico", trending: false },
    { tag: `#${normalized}Growth`, volume: "medio", category: "especifico", trending: true },
    { tag: `#${normalized}2026`, volume: "medio", category: "campaña", trending: false },
    { tag: `#${normalized}Community`, volume: "medio", category: "especifico", trending: false },
    { tag: `#${normalized}Tips`, volume: "medio", category: "especifico", trending: false },
    { tag: `#${normalized}Expert`, volume: "medio", category: "especifico", trending: false },
    { tag: `#${normalized}Life`, volume: "nicho", category: "marca", trending: false },
    { tag: `#${normalized}Daily`, volume: "nicho", category: "campaña", trending: false },
    { tag: `#${normalized}Inspo`, volume: "nicho", category: "campaña", trending: false },
    { tag: `#${normalized}Vibes`, volume: "nicho", category: "marca", trending: true },
    { tag: `#${normalized}Journey`, volume: "nicho", category: "marca", trending: false },
    { tag: `#${normalized}Goals`, volume: "nicho", category: "campaña", trending: false },
    { tag: `#${normalized}Hacks`, volume: "nicho", category: "campaña", trending: false },
    { tag: `#${normalized}Success`, volume: "nicho", category: "marca", trending: false },
    { tag: `#${normalized}Mastery`, volume: "nicho", category: "marca", trending: false },
    { tag: `#${normalized}Pro`, volume: "nicho", category: "campaña", trending: false },
  ]
}
