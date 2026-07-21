export interface ScriptInput {
  topic: string
  platform: "instagram" | "tiktok" | "youtube" | "linkedin"
  niche?: string
  tone?: string
  brandVoice?: string
  targetAudience?: string
}

export function buildScriptPrompt(input: ScriptInput): string {
  const platformGuides: Record<string, string> = {
    instagram: "Formato Reel vertical (9:16). Hook en primeros 3 segundos. Duración: 15-60s. Estilo visual aspiracional.",
    tiktok: "Formato vertical. Hook inmediato. Trend audio si aplica. Duración: 15-30s. Edición rápida, cuts frecuentes.",
    youtube: "Formato horizontal (16:9) o Shorts vertical. Intro <5s que enganche. Duración Short: <60s. Video largo: 8-15min.",
    linkedin: "Formato horizontal o vertical. Profesional, tono educativo. Duración: 30-90s. Incluir call-to-action profesional.",
  }

  return `Eres un copywriter experto en marketing digital para redes sociales.

## Brief del video
- **Tema**: ${input.topic}
- **Plataforma**: ${input.platform}
- **Nicho**: ${input.niche || "general"}
- **Tono**: ${input.tone || "persuasivo"}

## Guía de plataforma
${platformGuides[input.platform] || platformGuides.instagram}

## Instrucciones
Genera un guion COMPLETO para el video estructurado EXACTAMENTE así:

### 🎯 HOOK (primeros 3 segundos)
Frase que detenga el scroll. Debe generar curiosidad, urgencia o identificación inmediata.

### 📝 CUERPO (desarrollo)
El mensaje central. Incluye:
- El problema o deseo del espectador
- La solución o insight
- Prueba social o evidencia (dato, testimonio, caso)

### 👇 CTA
Llamada a la acción específica para esta plataforma y nicho.

### 🏷️ HASHTAGS
5-10 hashtags optimizados para alcance en ${input.platform}.

## Reglas
- NO uses emojis en exceso (máx 2-3)
- El hook debe ser una sola línea, potente
- El cuerpo no debe superar 60 palabras
- El CTA debe ser medible ("Comenta X" o "Link en bio")

Devuelve SOLO el JSON sin markdown:
{
  "hook": "...",
  "body": "...",
  "cta": "...",
  "hashtags": ["...", "..."],
  "fullScript": "..."
}`
}
