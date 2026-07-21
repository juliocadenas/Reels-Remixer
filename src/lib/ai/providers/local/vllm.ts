import { BaseProvider } from "../../base-provider"
import type { CompletionRequest, CompletionResponse, ProviderConfig } from "../../types"

const VLLM_BASE = "http://localhost:8000"

export class VLLMProvider extends BaseProvider {
  name = "vllm"
  defaultModel = "Qwen/Qwen2.5-72B-Instruct"

  constructor(config: ProviderConfig = {}) {
    super({ ...config, baseUrl: config.baseUrl || VLLM_BASE })
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const model = req.model || this.defaultModel

    const res = await fetch(`${this.config.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: req.messages,
        temperature: req.temperature ?? 0.7,
        max_tokens: req.maxTokens ?? 4096,
      }),
    })

    if (!res.ok) {
      const err = await res.text()
      throw new Error(`vLLM ${res.status}: ${err}`)
    }

    const data = await res.json()
    return {
      content: data.choices[0].message.content,
      model: data.model || model,
      provider: this.name,
      usage: data.usage && {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
      },
    }
  }
}
