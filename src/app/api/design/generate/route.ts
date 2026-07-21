import { NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { gateway } from "@/lib/ai/gateway"

const STYLE_PROMPTS: Record<string, string> = {
  "minimalist": "Minimalista, clean, lots of negative space, elegant typography, neutral colors",
  "bold": "Bold, vibrant colors, strong contrast, large typography, attention-grabbing",
  "corporate": "Corporate style, blue tones, clean lines, professional layout, grid-based",
  "neon": "Neon aesthetic, dark background, bright neon gradients, futuristic vibe",
  "retro": "Retro/vintage style, warm tones, grain texture, 80s/90s aesthetic",
  "luxury": "Luxury style, gold accents, dark elegant background, serif typography, premium feel",
  "playful": "Playful style, bright pastels, rounded shapes, fun illustrations, friendly vibe",
  "editorial": "Editorial style, magazine-quality layout, sophisticated typography, photo-centric",
}

const FORMAT_CONFIG: Record<string, { width: number; height: number; label: string }> = {
  "instagram-post": { width: 1080, height: 1080, label: "Instagram Post 1:1" },
  "instagram-story": { width: 1080, height: 1920, label: "Instagram Story 9:16" },
  "facebook-ad": { width: 1200, height: 628, label: "Facebook Ad 1.91:1" },
  "twitter-post": { width: 1600, height: 900, label: "Twitter Post 16:9" },
  "linkedin-banner": { width: 1584, height: 396, label: "LinkedIn Banner" },
  "youtube-thumbnail": { width: 1280, height: 720, label: "YouTube Thumbnail" },
  "tiktok-video": { width: 1080, height: 1920, label: "TikTok Video 9:16" },
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { prompt, format, style, brandKit } = body

    if (!prompt) return NextResponse.json({ error: "Prompt is required" }, { status: 400 })

    const fmt = FORMAT_CONFIG[format] || FORMAT_CONFIG["instagram-post"]
    const styleGuide = STYLE_PROMPTS[style] || STYLE_PROMPTS["minimalist"]

    const enhancedPrompt = brandKit
      ? `${prompt}. Style: ${styleGuide}. Brand: ${brandKit}`
      : `${prompt}. Style: ${styleGuide}. Format: ${fmt.width}x${fmt.height}`

    const comfy = gateway.getComfyUI()
    const comfyAvailable = await comfy.isAvailable()

    if (comfyAvailable) {
      const result = await comfy.generate({
        prompt: enhancedPrompt,
        width: fmt.width,
        height: fmt.height,
        steps: 30,
      })

      return NextResponse.json({
        images: result.images,
        format: fmt,
        style,
        source: "comfyui",
        workflow: result.workflow,
      })
    }

    const imageUrl = `https://placehold.co/${fmt.width}x${fmt.height}?text=${encodeURIComponent(prompt.slice(0, 50))}`
    return NextResponse.json({
      images: [imageUrl],
      format: fmt,
      style,
      source: "fallback",
      note: "ComfyUI no está disponible. Se generó placeholder.",
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Generation failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({
    formats: FORMAT_CONFIG,
    styles: Object.keys(STYLE_PROMPTS),
  })
}
