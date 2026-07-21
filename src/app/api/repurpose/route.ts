import { NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { gateway } from "@/lib/ai/gateway"
import { prisma } from "@/lib/db"

const PLATFORM_STRATEGIES: Record<string, string> = {
  instagram: "Formato vertical 9:16. Texto corto, gancho visual, call-to-action directo. Usa emojis y hashtags.",
  tiktok: "Formato vertical 9:16. Texto ultracorto, ritmo rápido, trending sounds. Lenguaje Gen Z, hashtags nicho.",
  youtube: "Formato horizontal 16:9. Script narrativo con intro gancho, desarrollo y cierre. Descripción SEO.",
  linkedin: "Formato profesional. Texto reflexivo, datos, opinión sectorial. Hashtags relevantes. 1200-2000 caracteres.",
  twitter: "Formato texto corto. Hilo o post individual. Gancho potente, datos, CTA. 280 caracteres por post.",
  facebook: "Formato mixto. Texto conversacional, emojis, preguntas para engagement. Ideal para grupos.",
  threads: "Formato conversacional. Opinión o comentario corto. Tono auténtico, sin marca pulida. 500 caracteres.",
}

const PLATFORM_LABELS: Record<string, string> = {
  instagram: "Instagram (Reel/Post)",
  tiktok: "TikTok",
  youtube: "YouTube Shorts",
  linkedin: "LinkedIn",
  twitter: "X / Twitter",
  facebook: "Facebook",
  threads: "Threads",
}

const PLATFORM_FORMATS: Record<string, string> = {
  instagram: "reel",
  tiktok: "video",
  youtube: "short",
  linkedin: "post",
  twitter: "post",
  facebook: "post",
  threads: "post",
}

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

    for (const platform of platforms) {
      const strategy = PLATFORM_STRATEGIES[platform] || "Formato genérico para redes sociales."
      const prompt = `Eres un estratega de contenido para redes sociales.

CONTENIDO ORIGINAL:
${content ? `"${content}"` : `URL de referencia: ${sourceUrl}`}

${sourceType ? `Tipo: ${sourceType}` : ""}

PLATAFORMA DESTINO: ${PLATFORM_LABELS[platform] || platform} — ${strategy}

INSTRUCCIONES:
1. Adapta el contenido para ${PLATFORM_LABELS[platform] || platform} siguiendo las reglas de formato.
2. Mantén la esencia del mensaje pero optimizado para la plataforma.
3. Incluye el texto completo listo para publicar.
4. No incluyas explicaciones adicionales, solo el contenido adaptado.
5. Si aplica, sugiere hashtags relevantes al final separados por espacio.

Responde solo con el contenido adaptado, sin prefacios.`

      const aiResponse = await gateway.complete({
        messages: [
          { role: "system", content: "Eres un estratega de contenido experto en adaptar contenido entre plataformas sociales." },
          { role: "user", content: prompt },
        ],
        model: "ollama/llama3.1:70b",
        temperature: 0.7,
      })

      results[platform] = {
        copy: aiResponse.content || "Error generando variante",
        strategy,
        format: PLATFORM_FORMATS[platform] || "post",
      }
    }

    return NextResponse.json({ results, sourceContent: content || sourceUrl, platforms })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Repurpose failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
