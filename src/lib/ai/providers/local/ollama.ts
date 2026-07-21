import { BaseProvider } from "../../base-provider"
import type { CompletionRequest, CompletionResponse, ProviderConfig } from "../../types"

const OLLAMA_BASE = "http://localhost:11434"

export class OllamaProvider extends BaseProvider {
  name = "ollama"
  defaultModel = "llama3.1:70b"

  constructor(config: ProviderConfig = {}) {
    super({ ...config, baseUrl: config.baseUrl || OLLAMA_BASE })
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const model = req.model || this.defaultModel

    const res = await fetch(`${this.config.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: req.messages,
        options: {
          temperature: req.temperature ?? 0.7,
          num_predict: req.maxTokens ?? 4096,
        },
        stream: false,
      }),
    })

    if (!res.ok) {
      const err = await res.text()
      throw new Error(`Ollama ${res.status}: ${err}`)
    }

    const data = await res.json()
    return {
      content: data.message.content,
      model: data.model || model,
      provider: this.name,
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      const res = await fetch(`${this.config.baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(3000),
      })
      return res.ok
    } catch {
      return false
    }
  }

  async listModels(): Promise<string[]> {
    try {
      const res = await fetch(`${this.config.baseUrl}/api/tags`)
      const data = await res.json()
      return data.models?.map((m: { name: string }) => m.name) || []
    } catch {
      return []
    }
  }
}
