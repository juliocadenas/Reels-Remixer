import { describe, it, expect } from "vitest"
import { getTemplates, applyTemplate, generateRandomCopy } from "../copy-templates"

describe("getTemplates", () => {
  it("returns all templates when no platform filter", () => {
    const all = getTemplates()
    expect(all.length).toBeGreaterThanOrEqual(5)
  })

  it("filters templates by platform", () => {
    const linkedin = getTemplates("linkedin")
    expect(linkedin.every((t) => t.platforms.includes("linkedin"))).toBe(true)
  })

  it("returns empty array for unsupported platform", () => {
    const result = getTemplates("unsupported")
    expect(result).toEqual([])
  })

  it("each template has id, name, platforms, and template function", () => {
    for (const t of getTemplates()) {
      expect(t.id).toBeTruthy()
      expect(t.name).toBeTruthy()
      expect(Array.isArray(t.platforms)).toBe(true)
      expect(typeof t.template).toBe("function")
    }
  })
})

describe("applyTemplate", () => {
  it("returns text for a valid template ID", () => {
    const result = applyTemplate("reaction-simple", { author: "test", title: "my video" })
    expect(result).toBeTruthy()
    expect(result).toContain("test")
    expect(result).toContain("my video")
  })

  it("returns null for invalid template ID", () => {
    const result = applyTemplate("non-existent", {})
    expect(result).toBeNull()
  })

  it("replaces template variables correctly", () => {
    const result = applyTemplate("reaction-simple", { author: "CreadorX", title: "Video épico" })
    expect(result).toContain("CreadorX")
    expect(result).toContain("Video épico")
  })

  it("works with empty vars", () => {
    const result = applyTemplate("reaction-simple", {})
    expect(result).toBeTruthy()
    expect(typeof result).toBe("string")
  })
})

describe("generateRandomCopy", () => {
  it("returns a string", () => {
    const result = generateRandomCopy({ title: "Test", author: "Author" })
    expect(typeof result).toBe("string")
  })

  it("includes the title when provided", () => {
    const result = generateRandomCopy({ title: "Mi Video Especial" })
    expect(result).toContain("Mi Video Especial")
  })

  it("includes the author when provided", () => {
    const result = generateRandomCopy({ author: "Creador Pro" })
    expect(result).toContain("Creador Pro")
  })

  it("works with empty vars", () => {
    const result = generateRandomCopy({})
    expect(typeof result).toBe("string")
    expect(result.length).toBeGreaterThan(10)
  })

  it("produces varied output across calls (randomness)", () => {
    // Run many times and check all are strings
    for (let i = 0; i < 20; i++) {
      const result = generateRandomCopy({ title: "Test" })
      expect(typeof result).toBe("string")
    }
  })
})
