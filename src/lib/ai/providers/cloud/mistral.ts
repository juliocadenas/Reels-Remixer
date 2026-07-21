import { BaseProvider } from "../../base-provider"
import type { CompletionRequest, CompletionResponse, ProviderConfig } from "../../types"

const MISTRAL_BASE = "https://api.mistral.ai/v1"

export class MistralProvider extends BaseProvider {
  name = "mistral"
  defaultModel = "mistral-small-latest"

  constructor(config: ProviderConfig = {}) {
    super({ ...config, baseUrl: config.baseUrl || MISTRAL_BASE })
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const apiKey = this.getApiKey()
    const model = req.model || this.defaultModel

    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: req.messages,
        temperature: req.temperature ?? 0.7,
        max_tokens: req.maxTokens ?? 4096,
      }),
    })

    if (!res.ok) {
      const err = await res.text()
      throw new Error(`Mistral ${res.status}: ${err}`)
    }

    const data = await res.json()
    return {
      content: data.choices[0].message.content,
      model: data.model,
      provider: this.name,
      usage: data.usage && {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
      },
    }
  }
}
