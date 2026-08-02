import { describe, it, expect } from "vitest"
import {
  getAspectTarget,
  buildAspectFilter,
  buildWatermarkOverlay,
  calcPipDimensions,
  buildPipFilter,
  capStyle,
  escapeFFmpegPath,
  needsRemixFilter,
  buildEncodingArgs,
  buildCaptionsFilter,
  buildMusicAudio,
} from "../remix-args"
import type { RemixOptions } from "../remix-args"

describe("remix-args", () => {
  describe("getAspectTarget", () => {
    it("devuelve target para ratios válidos", () => {
      expect(getAspectTarget("9:16")).toEqual({ w: 1080, h: 1920 })
      expect(getAspectTarget("16:9")).toEqual({ w: 1920, h: 1080 })
      expect(getAspectTarget("1:1")).toEqual({ w: 1080, h: 1080 })
      expect(getAspectTarget("4:5")).toEqual({ w: 1080, h: 1350 })
    })

    it("devuelve null para ratio inválido u original", () => {
      expect(getAspectTarget("original")).toBeNull()
      expect(getAspectTarget("21:9")).toBeNull()
      expect(getAspectTarget("")).toBeNull()
    })
  })

  describe("buildAspectFilter", () => {
    it("hace crop horizontal cuando src es más ancho que dst", () => {
      // 1920x1080 → 9:16 (1080x1920): srcR(1.78) > dstR(0.5625), recorta laterales
      const f = buildAspectFilter(1920, 1080, { w: 1080, h: 1920 })
      expect(f).toMatch(/^\[0:v\]crop=/)
      expect(f).toContain("scale=1080:1920")
      expect(f).toContain("setsar=1")
      expect(f).toContain("[vA]")
    })

    it("hace crop vertical cuando src es más alto que dst", () => {
      // 1080x1920 → 16:9 (1920x1080): srcR(0.5625) < dstR(1.78), recorta arriba/abajo
      const f = buildAspectFilter(1080, 1920, { w: 1920, h: 1080 })
      expect(f).toContain("scale=1920:1080")
      expect(f).toContain("[vA]")
    })

    it("cuando src aspect == dst aspect, toma el branch else (crop vertical)", () => {
      const f = buildAspectFilter(1080, 1080, { w: 1080, h: 1080 })
      expect(f).toContain("crop=1080:1080")
    })
  })

  describe("buildWatermarkOverlay", () => {
    const W = 1920
    const H = 1080

    it("top-left usa margen 16", () => {
      const { filter, label } = buildWatermarkOverlay(W, H, "top-left", 1, "0:v")
      expect(filter).toContain("overlay=16:16")
      expect(label).toBe("vW")
    })

    it("top-right calcula X con ow=160 y margen 16", () => {
      const { filter } = buildWatermarkOverlay(W, H, "top-right", 1, "0:v")
      // W - 160 - 16 = 1744
      expect(filter).toContain("overlay=1744:16")
    })

    it("bottom-left calcula Y con ow=160 y margen 16", () => {
      const { filter } = buildWatermarkOverlay(W, H, "bottom-left", 1, "0:v")
      // H - 160 - 16 = 904
      expect(filter).toContain("overlay=16:904")
    })

    it("default cae a bottom-right", () => {
      const { filter } = buildWatermarkOverlay(W, H, "bottom-right", 1, "0:v")
      expect(filter).toContain("overlay=1744:904")
    })
  })

  describe("calcPipDimensions", () => {
    it("calcula ps como % de W", () => {
      const { ps, ph } = calcPipDimensions(1080, 25)
      // 1080 * 0.25 = 270
      expect(ps).toBe(270)
      // 270 * 1.78 = 480.6 → 481
      expect(ph).toBe(Math.round(270 * 1.78))
    })

    it("default pipSize=25 cuando no se pasa", () => {
      const { ps } = calcPipDimensions(1000)
      expect(ps).toBe(250)
    })

    it("pipSize=50 duplica", () => {
      const { ps } = calcPipDimensions(1000, 50)
      expect(ps).toBe(500)
    })
  })

  describe("buildPipFilter", () => {
    const W = 1080
    const H = 1920

    it("genera scale + overlay encadenados", () => {
      const { filter, label } = buildPipFilter(W, H, "bottom-left", 25, 2, "vW")
      expect(filter).toContain("[2:v]scale=")
      expect(filter).toContain("[pip]")
      expect(filter).toContain("[vW][pip]overlay=")
      expect(label).toBe("vP")
    })

    it("top-right posiciona X correcto", () => {
      const { ps } = calcPipDimensions(W, 25)
      const { filter } = buildPipFilter(W, H, "top-right", 25, 2, "vW")
      const expectedX = W - ps - 16
      expect(filter).toContain(`overlay=${expectedX}:16`)
    })
  })

  describe("capStyle", () => {
    it("devuelve los 3 estilos conocidos", () => {
      const white = capStyle("white")
      const yellow = capStyle("yellow")
      const neon = capStyle("neon")
      expect(white).toContain("FontSize=22")
      expect(white).toContain("PrimaryColour=&H00FFFFFF")
      expect(yellow).toContain("PrimaryColour=&H00FFFF")
      expect(neon).toContain("FontSize=24")
      expect(neon).toContain("Outline=2")
    })

    it("default cae a white", () => {
      expect(capStyle("invalid")).toBe(capStyle("white"))
    })
  })

  describe("escapeFFmpegPath", () => {
    it("convierte backslashes a forward slashes (Windows)", () => {
      // Windows path: primero \\ → /, luego : → \: (escape)
      expect(escapeFFmpegPath("C:\\storage\\uploads\\file.mp4")).toBe("C\\:/storage/uploads/file.mp4")
    })

    it("escapa colons con backslash", () => {
      expect(escapeFFmpegPath("C:/path")).toBe("C\\:/path")
    })

    it("combina ambos en rutas Windows", () => {
      expect(escapeFFmpegPath("C:\\a:b")).toBe("C\\:/a\\:b")
    })

    it("no altera rutas unix simples", () => {
      expect(escapeFFmpegPath("/tmp/file.srt")).toBe("/tmp/file.srt")
    })
  })

  describe("needsRemixFilter", () => {
    it("false para opciones vacías", () => {
      expect(needsRemixFilter({ inputFile: "/x.mp4" })).toBe(false)
    })

    it("true cuando hay aspect ratio distinto de original", () => {
      const opts: RemixOptions = { inputFile: "/x.mp4", aspectRatio: "9:16" }
      expect(needsRemixFilter(opts)).toBe(true)
    })

    it("false cuando aspectRatio es 'original'", () => {
      const opts: RemixOptions = { inputFile: "/x.mp4", aspectRatio: "original" }
      expect(needsRemixFilter(opts)).toBe(false)
    })

    it("true cuando hay trimStart", () => {
      const opts: RemixOptions = { inputFile: "/x.mp4", trimStart: 5 }
      expect(needsRemixFilter(opts)).toBe(true)
    })

    it("true cuando hay watermarkFile", () => {
      const opts: RemixOptions = { inputFile: "/x.mp4", watermarkFile: "/logo.png" }
      expect(needsRemixFilter(opts)).toBe(true)
    })

    it("true cuando hay captions con contenido", () => {
      const opts: RemixOptions = { inputFile: "/x.mp4", captions: "1\n00:00:01 --> ..." }
      expect(needsRemixFilter(opts)).toBe(true)
    })

    it("false cuando captions es whitespace only", () => {
      const opts: RemixOptions = { inputFile: "/x.mp4", captions: "   " }
      expect(needsRemixFilter(opts)).toBe(false)
    })

    it("true cuando hay musicFile", () => {
      const opts: RemixOptions = { inputFile: "/x.mp4", musicFile: "/song.mp3" }
      expect(needsRemixFilter(opts)).toBe(true)
    })
  })

  describe("buildEncodingArgs", () => {
    it("contiene codec y preset estándar", () => {
      const args = buildEncodingArgs()
      expect(args).toEqual(expect.arrayContaining([
        "-c:v", "libx264",
        "-preset", "medium",
        "-crf", "23",
        "-c:a", "aac",
        "-b:a", "128k",
        "-movflags", "+faststart",
      ]))
    })
  })

  describe("buildCaptionsFilter", () => {
    it("construye subtitles filter con force_style", () => {
      const { filter, label } = buildCaptionsFilter("/tmp/sub.srt", "white", "vP")
      expect(filter).toContain("subtitles=/tmp/sub.srt")
      expect(filter).toContain("force_style=")
      expect(filter).toContain("[vP]")
      expect(filter).toContain("[vC]")
      expect(label).toBe("vC")
    })
  })

  describe("buildMusicAudio", () => {
    it("devuelve amovie + amix filters", () => {
      const { filters, audioMap } = buildMusicAudio("/tmp/song.mp3", 30)
      expect(filters).toHaveLength(2)
      expect(filters[0]).toContain("amovie=/tmp/song.mp3")
      expect(filters[0]).toContain("[bg]")
      expect(filters[1]).toContain("amix=inputs=2")
      expect(filters[1]).toContain("weights=1 0.30")
      expect(audioMap).toBe("[aout]")
    })

    it("default volume 30", () => {
      const { filters } = buildMusicAudio("/x.mp3")
      expect(filters[1]).toContain("weights=1 0.30")
    })

    it("volume 100 produce weights=1 1.00", () => {
      const { filters } = buildMusicAudio("/x.mp3", 100)
      expect(filters[1]).toContain("weights=1 1.00")
    })

    it("volume 0 produce weights=1 0.00", () => {
      const { filters } = buildMusicAudio("/x.mp3", 0)
      expect(filters[1]).toContain("weights=1 0.00")
    })
  })
})
