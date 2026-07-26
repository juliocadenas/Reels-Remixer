import { describe, it, expect } from "vitest"
import { downloadSchema, remixSchema, publishSchema } from "../schemas"

describe("schemas", () => {
  describe("downloadSchema", () => {
    it("accepts valid URL", () => {
      const result = downloadSchema.safeParse({ url: "https://youtube.com/watch?v=abc" })
      expect(result.success).toBe(true)
    })

    it("rejects invalid URL", () => {
      const result = downloadSchema.safeParse({ url: "not-a-url" })
      expect(result.success).toBe(false)
    })

    it("rejects missing url", () => {
      const result = downloadSchema.safeParse({})
      expect(result.success).toBe(false)
    })
  })

  describe("remixSchema", () => {
    it("accepts minimal valid input", () => {
      const result = remixSchema.safeParse({ inputFile: "uploads/video.mp4" })
      expect(result.success).toBe(true)
    })

    it("rejects empty inputFile", () => {
      const result = remixSchema.safeParse({ inputFile: "" })
      expect(result.success).toBe(false)
    })

    it("rejects invalid aspectRatio", () => {
      const result = remixSchema.safeParse({ inputFile: "x.mp4", aspectRatio: "21:9" })
      expect(result.success).toBe(false)
    })

    it("accepts full valid input", () => {
      const result = remixSchema.safeParse({
        inputFile: "uploads/video.mp4",
        watermarkFile: "uploads/logo.png",
        watermarkPosition: "top-right",
        pipSize: 25,
        aspectRatio: "9:16",
        trimStart: 5,
        trimEnd: 30,
        captionStyle: "neon",
      })
      expect(result.success).toBe(true)
    })
  })

  describe("publishSchema", () => {
    it("accepts valid input", () => {
      const result = publishSchema.safeParse({
        videoPath: "remixed/out.mp4",
        copy: "Check this out!",
        platforms: ["youtube", "tiktok"],
      })
      expect(result.success).toBe(true)
    })

    it("rejects empty platforms", () => {
      const result = publishSchema.safeParse({
        videoPath: "remixed/out.mp4",
        copy: "text",
        platforms: [],
      })
      expect(result.success).toBe(false)
    })
  })
})
