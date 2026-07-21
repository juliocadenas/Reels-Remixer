import { BaseProvider } from "../../base-provider"
import type { CompletionRequest, CompletionResponse, ProviderConfig } from "../../types"

const ANTHROPIC_BASE = "https://api.anthropic.com/v1"

export class AnthropicProvider extends BaseProvider {
  name = "anthropic"
  defaultModel = "claude-3.5-sonnet"

  constructor(config: ProviderConfig = {}) {
    super({ ...config, baseUrl: config.baseUrl || ANTHROPIC_BASE })
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const apiKey = this.getApiKey()
    const model = req.model || this.defaultModel

    const systemMessage = req.messages.find((m) => m.role === "system")?.content
    const userMessages = req.messages.filter((m) => m.role !== "system")

    const res = await fetch(`${this.config.baseUrl}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        system: systemMessage,
        messages: userMessages.map((m) => ({ role: m.role, content: m.content })),
        temperature: req.temperature ?? 0.7,
        max_tokens: req.maxTokens ?? 4096,
      }),
    })

    if (!res.ok) {
      const err = await res.text()
      throw new Error(`Anthropic ${res.status}: ${err}`)
    }

    const data = await res.json()
    return {
      content: data.content[0].text,
      model: data.model,
      provider: this.name,
      usage: data.usage && {
        promptTokens: data.usage.input_tokens,
        completionTokens: data.usage.output_tokens,
        totalTokens: data.usage.input_tokens + data.usage.output_tokens,
      },
    }
  }
}
