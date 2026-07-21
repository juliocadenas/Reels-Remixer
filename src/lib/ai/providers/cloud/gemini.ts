import { BaseProvider } from "../../base-provider"
import type { CompletionRequest, CompletionResponse, ProviderConfig } from "../../types"

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta"

export class GeminiProvider extends BaseProvider {
  name = "gemini"
  defaultModel = "gemini-2.0-flash"

  constructor(config: ProviderConfig = {}) {
    super({ ...config, baseUrl: config.baseUrl || GEMINI_BASE })
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const apiKey = this.getApiKey()
    const model = req.model || this.defaultModel

    const contents = req.messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }))

    const res = await fetch(
      `${this.config.baseUrl}/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature: req.temperature ?? 0.7,
            maxOutputTokens: req.maxTokens ?? 4096,
          },
        }),
      }
    )

    if (!res.ok) {
      const err = await res.text()
      throw new Error(`Gemini ${res.status}: ${err}`)
    }

    const data = await res.json()
    return {
      content: data.candidates[0].content.parts[0].text,
      model,
      provider: this.name,
      usage: data.usageMetadata && {
        promptTokens: data.usageMetadata.promptTokenCount,
        completionTokens: data.usageMetadata.candidatesTokenCount,
        totalTokens: data.usageMetadata.totalTokenCount,
      },
    }
  }
}
