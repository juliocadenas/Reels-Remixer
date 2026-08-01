import { describe, it, expect } from "vitest"
import {
  buildRepurposePrompt,
  getPlatformStrategy,
  getPlatformFormat,
  getPlatformLabel,
  PLATFORM_STRATEGIES,
  PLATFORM_LABELS,
  PLATFORM_FORMATS,
} from "../repurpose"

describe("repurpose prompts", () => {
  describe("PLATFORM lookup maps", () => {
    it("cubren todos los handles canónicos", () => {
      const handles = Object.keys(PLATFORM_STRATEGIES)
      expect(handles.sort()).toEqual(["facebook", "instagram", "linkedin", "threads", "tiktok", "twitter", "youtube"])
    })

    it("PLATFORM_LABELS y PLATFORM_FORMATS cubren los mismos handles", () => {
      const handles = Object.keys(PLATFORM_STRATEGIES)
      expect(Object.keys(PLATFORM_LABELS)).toEqual(handles)
      expect(Object.keys(PLATFORM_FORMATS)).toEqual(handles)
    })
  })

  describe("getPlatformStrategy", () => {
    it("retorna la estrategia conocida", () => {
      expect(getPlatformStrategy("instagram")).toBe(PLATFORM_STRATEGIES.instagram)
    })
    it("retorna fallback genérico para desconocida", () => {
      expect(getPlatformStrategy("snapchat")).toBe("Formato genérico para redes sociales.")
    })
  })

  describe("getPlatformFormat", () => {
    it("retorna 'reel' para instagram", () => {
      expect(getPlatformFormat("instagram")).toBe("reel")
    })
    it("retorna 'post' para linkedin", () => {
      expect(getPlatformFormat("linkedin")).toBe("post")
    })
    it("retorna 'post' fallback para snapchat", () => {
      expect(getPlatformFormat("snapchat")).toBe("post")
    })
  })

  describe("getPlatformLabel", () => {
    it("retorna el label conocido", () => {
      expect(getPlatformLabel("youtube")).toBe("YouTube Shorts")
    })
    it("retorna el handle mismo como fallback", () => {
      expect(getPlatformLabel("snapchat")).toBe("snapchat")
    })
  })

  describe("buildRepurposePrompt", () => {
    it("usa el content literal cuando se provee", () => {
      const p = buildRepurposePrompt({ content: "Mi primer reel", platform: "tiktok" })
      expect(p).toContain('"Mi primer reel"')
      expect(p).toContain("TikTok")
      expect(p).not.toContain("URL de referencia")
    })

    it("usa la sourceUrl cuando no hay content", () => {
      const p = buildRepurposePrompt({ sourceUrl: "https://tiktok.com/v/abc", platform: "instagram" })
      expect(p).toContain("https://tiktok.com/v/abc")
      expect(p).toContain("Instagram (Reel/Post)")
    })

    it("incluye la estrategia de plataforma", () => {
      const p = buildRepurposePrompt({ content: "x", platform: "linkedin" })
      expect(p).toContain(PLATFORM_STRATEGIES.linkedin)
    })

    it("incluye sourceType opcional cuando se provee", () => {
      const p = buildRepurposePrompt({ content: "x", sourceType: "video", platform: "tiktok" })
      expect(p).toContain("Tipo: video")
    })

    it("no incluye linea de tipo cuando sourceType falta", () => {
      const p = buildRepurposePrompt({ content: "x", platform: "tiktok" })
      expect(p).not.toContain("Tipo:")
    })

    it("usa fallback genérico para plataforma desconocida", () => {
      const p = buildRepurposePrompt({ content: "x", platform: "snapchat" })
      expect(p).toContain("snapchat")
      expect(p).toContain("Formato genérico")
    })

    it("mantiene la esencia del contenido en el prompt", () => {
      const p = buildRepurposePrompt({ content: "Hook viral de marketing", platform: "youtube" })
      expect(p).toContain("Hook viral de marketing")
      expect(p).toContain("YouTube Shorts")
    })
  })
})
