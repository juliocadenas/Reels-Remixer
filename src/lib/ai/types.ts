export interface ChatMessage {
  role: "system" | "user" | "assistant"
  content: string
}

export interface CompletionRequest {
  messages: ChatMessage[]
  model: string
  temperature?: number
  maxTokens?: number
  stream?: boolean
}

export interface CompletionResponse {
  content: string
  model: string
  provider: string
  usage?: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

export interface ProviderConfig {
  apiKey?: string
  baseUrl?: string
  defaultModel?: string
}

export interface AIProvider {
  name: string
  defaultModel: string
  complete(req: CompletionRequest): Promise<CompletionResponse>
  completeStream?(req: CompletionRequest): AsyncIterable<string>
}

export type ModelRoutingPolicy = {
  pattern: RegExp
  provider: string
  model: string
}[]
