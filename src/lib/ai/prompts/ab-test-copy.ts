export interface ABTestPromptInput {
  topic: string
  platform: "instagram" | "tiktok" | "youtube" | "linkedin"
  niche?: string
}

/**
 * Genera dos prompts distintos para producir variantes A/B de copy.
 * Variante A: tono aspiracional, hook curioso.
 * Variante B: tono disruptivo/contraintuitivo, hook provocador.
 */
export function buildABTestPrompts(input: ABTestPromptInput): { a: string; b: string } {
  const base = `Eres un copywriter experto en ${input.platform}.
## Tema central
${input.topic}
${input.niche ? `**Nicho**: ${input.niche}` : ""}

## Reglas
- 80-150 palabras máximas
- Hook en primera línea (visible sin "ver más")
- Emojis con moderación (2-4 máximo)
- CTA claro al final
- Sin hashtags (van en bloque aparte)

Devuelve SOLO JSON: { "caption": string, "cta": string, "hashtags": string[] }`

  return {
    a: `${base}

## Variante A — TONO ASPIRACIONAL
- Hook que despierte curiosidad y deseo
- Tono cercano, segunda persona ("tú")
- Storytelling breve
- CTA de invitación suave`,
    b: `${base}

## Variante B — TONO DISRUPTIVO
- Hook contraintuitivo o provocador (sin clickbait falso)
- Toma una posición fuerte
- Datos/consecuencia tangible
- CTA directo y específico`,
  }
}
