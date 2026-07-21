export interface PlannerInput {
  clientName: string
  niche: string
  pillars: string[]
  tone: string
  products?: string[]
  season?: string
  goals?: string[]
}

export function buildPlannerPrompt(input: PlannerInput): string {
  return `Eres un planner de contenido para redes sociales.

## Cliente: ${input.clientName}
- **Nicho**: ${input.niche}
- **Pilares**: ${input.pillars.join(", ")}
- **Tono**: ${input.tone}
${input.products?.length ? `- **Productos/Servicios**: ${input.products.join(", ")}` : ""}
${input.season ? `- **Temporada**: ${input.season}` : ""}
${input.goals?.length ? `- **Objetivos**: ${input.goals.join(", ")}` : ""}

## Tarea
Genera un plan de contenido para 7 días (lunes a domingo) con 1 publicación por día.
Cada día debe rotar entre los pilares, alternando formatos (Reel, Carrusel, Story, Post texto).

Devuelve SOLO el JSON:
{
  "week": [
    {
      "day": "lunes",
      "pillar": "...",
      "format": "reel",
      "platforms": ["instagram", "tiktok"],
      "hook": "...",
      "scriptIdea": "...",
      "visualIdea": "...",
      "cta": "..."
    }
  ],
  "totalPosts": 7,
  "estimatedTimeMinutes": 60,
  "metadata": {
    "generatedFor": "${input.clientName}",
    "niche": "${input.niche}"
  }
}`
}
