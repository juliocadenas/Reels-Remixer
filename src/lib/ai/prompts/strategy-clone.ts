export interface StrategyInput {
  competitorHandle: string
  competitorPlatform: string
  niche: string
  clientName: string
  clientProducts?: string[]
}

export function buildStrategyPrompt(input: StrategyInput): string {
  return `Eres un analista de estrategias de contenido para redes sociales.

## Contexto
- **Competidor**: ${input.competitorHandle} (${input.competitorPlatform})
- **Nicho**: ${input.niche}
- **Cliente**: ${input.clientName}
- **Productos/Servicios**: ${input.clientProducts?.join(", ") || "No especificado"}

## Tarea
Analiza al competidor y genera una estrategia adaptada al cliente.

Devuelve SOLO el JSON:
{
  "pillars": [
    { "name": "Pilar 1", "description": "...", "examples": ["..."] }
  ],
  "cadence": { "recommended": 5, "perWeek": 5-7, "bestDays": ["lunes", "miercoles", "viernes"] },
  "tone": "...",
  "hooks": ["hook 1", "hook 2", "hook 3"],
  "ctas": ["cta 1", "cta 2", "cta 3"],
  "contentMix": { "educational": 40, "inspirational": 30, "promotional": 20, "entertainment": 10 },
  "topics": ["tema 1", "tema 2", "tema 3"],
  "hashtagStrategy": "descripción de la estrategia de hashtags",
  "gaps": ["oportunidad 1", "oportunidad 2"],
  "adaptationNotes": "Cómo adaptar esto al cliente"
}`
}
