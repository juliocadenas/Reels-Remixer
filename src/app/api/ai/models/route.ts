import { NextResponse } from "next/server"
import { gateway } from "@/lib/ai/gateway"

export async function GET() {
  try {
    const providers = gateway.getProviderNames()
    const models = providers.map((name) => {
      const provider = gateway.getProvider(name)
      return {
        provider: name,
        defaultModel: provider.defaultModel,
      }
    })

    // Check Ollama availability
    let ollamaModels: string[] = []
    try {
      const ollama = gateway.getOllama()
      ollamaModels = await ollama.listModels()
    } catch {
      // Ollama no disponible
    }

    return NextResponse.json({
      configured: models,
      available: providers,
      ollamaModels,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list models"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
