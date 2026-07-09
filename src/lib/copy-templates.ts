export interface CopyTemplate {
  id: string
  name: string
  platforms: string[]
  template: (vars: CopyVars) => string
}

export interface CopyVars {
  title?: string
  author?: string
  platform?: string
  duration?: number
}

const templates: CopyTemplate[] = [
  {
    id: "reaction-simple",
    name: "Reacción simple",
    platforms: ["instagram", "tiktok", "youtube"],
    template: (v) =>
      `🔥 Mi reacción a este video de ${v.author || "este creador"}!\n\n${v.title || ""}\n\n¿Qué opinan? 👇\n\n#reaccion #viral #marketing`,
  },
  {
    id: "afiliado-beneficio",
    name: "Afiliado — Beneficio",
    platforms: ["instagram", "tiktok", "youtube"],
    template: (v) =>
      `💎 Esto es increíble y TENÍAS que verlo.\n\n${v.title || ""}\n\nYo ya estoy aplicando esto en mi estrategia y los resultados hablan solos. 🚀\n\n👉 Comenta "INFO" si quieres saber más\n\n#afiliados #marketingdigital #emprendimiento`,
  },
  {
    id: "curiosidad",
    name: "Curiosidad / Hook",
    platforms: ["instagram", "tiktok"],
    template: (v) =>
      `😱 NADIE te va a contar esto pero...\n\n${v.title || "Mira este video"} y dime si no es una locura.\n\nGuardá este post para después 📌\n\n#datos #curiosidades #aprendeentiktok`,
  },
  {
    id: "testimonial",
    name: "Testimonial / Review",
    platforms: ["instagram", "tiktok", "youtube", "linkedin"],
    template: (v) =>
      `🎯 Honest review de ${v.title || "este producto/servicio"}.\n\nLlevo tiempo probándolo y esto es lo que realmente funciona:\n\n✅ Punto 1\n✅ Punto 2\n✅ Punto 3\n\nSi te sirve, guarda y comparte. 📌\n\n#review #opinion #marketingdigital`,
  },
  {
    id: "linkedin-profesional",
    name: "LinkedIn — Profesional",
    platforms: ["linkedin"],
    template: (v) =>
      `💡 Reflexión del día.\n\n${v.title || ""}\n\nEn el marketing de afiliados, la clave no está en vender, está en aportar valor. Este video me recordó por qué hago lo que hago.\n\n¿Y tú, qué opinas? 👇\n\n#marketing #afiliados #linkedin #crecimientoprofesional`,
  },
]

export function getTemplates(platform?: string): CopyTemplate[] {
  if (!platform) return templates
  return templates.filter((t) => t.platforms.includes(platform))
}

export function applyTemplate(id: string, vars: CopyVars): string | null {
  const tmpl = templates.find((t) => t.id === id)
  if (!tmpl) return null
  return tmpl.template(vars)
}

export function generateAICopy(vars: CopyVars): string {
  const platform = vars.platform || "instagram"

  const hooks = [
    "😱 NO vas a creer lo que descubrí...",
    "🔥 Esto cambió mi forma de ver el marketing",
    "💎 El secreto que nadie te cuenta sobre",
    "🎯 Si eres marketero, esto te interesa",
    "🚀 La estrategia que está funcionando AHORA",
  ]

  const cta = [
    '👉 Comenta "QUIERO" y te explico cómo',
    '💬 ¿Qué opinas? Déjamelo en los comentarios',
    '📌 Guarda este post para después',
    '🔔 Sígueme para más contenido como este',
  ]

  const hook = hooks[Math.floor(Math.random() * hooks.length)]
  const callToAction = cta[Math.floor(Math.random() * cta.length)]

  return `${hook}\n\n${vars.title || "Mira este video"} de ${vars.author || "este creador"}.\n\n${callToAction}\n\n#marketing #afiliados #viral`
}
