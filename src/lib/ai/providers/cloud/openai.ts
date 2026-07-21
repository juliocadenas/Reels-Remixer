import { BaseProvider } from "../../base-provider"
import type { CompletionRequest, CompletionResponse, ProviderConfig } from "../../types"

const OPENAI_BASE = "https://api.openai.com/v1"

export class OpenAIProvider extends BaseProvider {
  name = "openai"
  defaultModel = "gpt-4o-mini"

  constructor(config: ProviderConfig = {}) {
    super({ ...config, baseUrl: config.baseUrl || OPENAI_BASE })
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
      throw new Error(`OpenAI ${res.status}: ${err}`)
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
