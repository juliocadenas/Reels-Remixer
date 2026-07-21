export interface CopyInput {
  topic: string
  platform: "instagram" | "tiktok" | "youtube" | "linkedin"
  niche?: string
  tone?: string
  keyPoints?: string[]
}

export function buildCopyPrompt(input: CopyInput): string {
  return `Eres un estratega de contenido para redes sociales. Genera un caption/pie de publicación para ${input.platform}.

## Tema: ${input.topic}
${input.niche ? `**Nicho**: ${input.niche}` : ""}
${input.tone ? `**Tono**: ${input.tone}` : ""}
${input.keyPoints?.length ? `**Puntos clave**: ${input.keyPoints.join(", ")}` : ""}

## Reglas por plataforma
${input.platform === "linkedin" ? "- Tono profesional, extensión media (150-300 palabras)\n- Incluir reflexión o aprendizaje\n- Terminar con pregunta para engagement" : "- Tono conversacional, extensión corta (50-150 palabras)\n- Hook en primera línea\n- Espaciado para legibilidad móvil\n- Incluir CTA"}

Devuelve SOLO:
{
  "caption": "...",
  "cta": "...",
  "hashtags": ["...", "..."],
  "bestTimeToPost": "..."
}`
}
