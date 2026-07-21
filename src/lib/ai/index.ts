export { gateway, ComfyUIClient } from "./gateway"
export type { AIProvider, CompletionRequest, CompletionResponse, ProviderConfig, ChatMessage } from "./types"

// Prompts
export { buildScriptPrompt } from "./prompts/script-magnetico"
export type { ScriptInput } from "./prompts/script-magnetico"
export { buildCopyPrompt } from "./prompts/copy-multiplataforma"
export type { CopyInput } from "./prompts/copy-multiplataforma"
export { buildStrategyPrompt } from "./prompts/strategy-clone"
export type { StrategyInput } from "./prompts/strategy-clone"
export { buildPlannerPrompt } from "./prompts/weekly-planner"
export type { PlannerInput } from "./prompts/weekly-planner"
