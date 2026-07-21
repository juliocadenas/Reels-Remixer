import type { AIProvider, CompletionRequest, CompletionResponse, ProviderConfig } from "./types"

export abstract class BaseProvider implements AIProvider {
  abstract name: string
  abstract defaultModel: string
  protected config: ProviderConfig

  constructor(config: ProviderConfig = {}) {
    this.config = config
  }

  abstract complete(req: CompletionRequest): Promise<CompletionResponse>

  protected getApiKey(): string {
    if (this.config.apiKey) return this.config.apiKey
    throw new Error(`${this.name}: API key not configured. Set ${this.name.toUpperCase()}_API_KEY in .env`)
  }

  protected buildRequestBody(_req: CompletionRequest): Record<string, unknown> {
    throw new Error(`${this.name}: buildRequestBody not implemented`)
  }

  protected parseResponse(_raw: unknown, _model: string): CompletionResponse {
    throw new Error(`${this.name}: parseResponse not implemented`)
  }
}
