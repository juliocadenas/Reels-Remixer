import type { AIProvider, CompletionRequest, CompletionResponse } from "./types"
import type { ProviderConfig } from "./types"
import { OpenRouterProvider } from "./providers/cloud/openrouter"
import { OpenAIProvider } from "./providers/cloud/openai"
import { AnthropicProvider } from "./providers/cloud/anthropic"
import { GeminiProvider } from "./providers/cloud/gemini"
import { MistralProvider } from "./providers/cloud/mistral"
import { OllamaProvider } from "./providers/local/ollama"
import { VLLMProvider } from "./providers/local/vllm"
import { ComfyUIClient } from "./providers/local/comfyui"

export type { AIProvider, CompletionRequest, CompletionResponse, ProviderConfig }
export { ComfyUIClient }

type ProviderConstructor = new (config?: ProviderConfig) => AIProvider

const providerRegistry: Record<string, ProviderConstructor> = {
  openrouter: OpenRouterProvider,
  openai: OpenAIProvider,
  anthropic: AnthropicProvider,
  gemini: GeminiProvider,
  mistral: MistralProvider,
  ollama: OllamaProvider,
  vllm: VLLMProvider,
}

const providerDefaults: Record<string, string> = {
  openrouter: process.env.OPENROUTER_API_KEY || "",
  openai: process.env.OPENAI_API_KEY || "",
  anthropic: process.env.ANTHROPIC_API_KEY || "",
  gemini: process.env.GEMINI_API_KEY || "",
  mistral: process.env.MISTRAL_API_KEY || "",
}

const providerBaseUrls: Record<string, string> = {
  ollama: process.env.OLLAMA_BASE_URL || "http://localhost:11434",
  vllm: process.env.VLLM_BASE_URL || "http://localhost:8000",
  comfyui: process.env.COMFYUI_BASE_URL || "http://localhost:8188",
}

export class Gateway {
  private instances = new Map<string, AIProvider>()

  getProvider(name: string): AIProvider {
    const key = name.toLowerCase()
    let instance = this.instances.get(key)
    if (instance) return instance

    const Constructor = providerRegistry[key]
    if (!Constructor) {
      throw new Error(`AI provider "${name}" not found. Available: ${Object.keys(providerRegistry).join(", ")}`)
    }

    const config: ProviderConfig = {}
    if (providerDefaults[key]) config.apiKey = providerDefaults[key]
    if (providerBaseUrls[key]) config.baseUrl = providerBaseUrls[key]

    instance = new Constructor(config)
    this.instances.set(key, instance)
    return instance
  }

  resolveModel(model: string): { provider: string; model: string } {
    // Pattern: "provider/model" or just "model"
    if (model.includes("/")) {
      const parts = model.split("/")
      const provider = parts[0]
      const actualModel = parts.slice(1).join("/")
      return { provider, model: actualModel }
    }

    // Auto-detect by model name prefix
    if (model.startsWith("gpt") || model.startsWith("o1") || model.startsWith("o3")) {
      return { provider: "openai", model }
    }
    if (model.startsWith("claude")) {
      return { provider: "anthropic", model }
    }
    if (model.startsWith("gemini")) {
      return { provider: "gemini", model }
    }
    if (model.startsWith("mistral") || model.startsWith("open-mistral")) {
      return { provider: "mistral", model }
    }
    if (model.startsWith("llama") || model.startsWith("qwen") || model.startsWith("mixtral")) {
      return { provider: "ollama", model }
    }

    // Last resort: try to find any provider that has this model as default
    for (const p of Object.keys(providerRegistry)) {
      const instance = this.getProvider(p)
      if (instance.defaultModel === model) {
        return { provider: p, model }
      }
    }

    return { provider: "openrouter", model }
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const { provider: providerName, model } = this.resolveModel(req.model)
    const provider = this.getProvider(providerName)
    return provider.complete({ ...req, model })
  }

  getProviderNames(): string[] {
    return Object.keys(providerRegistry)
  }

  getOllama() {
    return this.getProvider("ollama") as OllamaProvider
  }

  getComfyUI(): ComfyUIClient {
    return new ComfyUIClient({
      baseUrl: providerBaseUrls.comfyui,
    })
  }
}

export const gateway = new Gateway()
