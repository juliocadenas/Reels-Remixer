import { describe, it, expect } from "vitest"
import { validateUrl } from "../downloader"

describe("validateUrl", () => {
  it("accepts a normal YouTube URL", () => {
    const result = validateUrl("https://youtube.com/watch?v=dQw4w9WgXcQ")
    expect(result).toBe("https://youtube.com/watch?v=dQw4w9WgXcQ")
  })

  it("accepts URLs with query params (& is valid in URLs)", () => {
    const result = validateUrl("https://tiktok.com/@user/video/123?lang=en&region=US")
    expect(result).toContain("tiktok.com")
  })

  it("rejects URLs with semicolons in path (shell injection vector)", () => {
    // ; is blocked by the regex as defense-in-depth
    expect(() => validateUrl("https://youtube.com/watch?v=abc;rm -rf /")).toThrow("URL contains invalid characters")
  })

  it("rejects URLs with backticks (command substitution)", () => {
    expect(() => validateUrl("https://youtube.com/watch?v=abc`id`")).toThrow("URL contains invalid characters")
  })

  it("rejects URLs with pipes", () => {
    expect(() => validateUrl("https://youtube.com/watch?v=abc|echo hacked")).toThrow("URL contains invalid characters")
  })

  it("rejects URLs with dollar sign command substitution", () => {
    expect(() => validateUrl("https://youtube.com/watch?v=$(rm -rf /)")).toThrow("URL contains invalid characters")
  })

  it("rejects non-http protocols (ftp)", () => {
    // ftp URL parses but fails protocol check
    expect(() => validateUrl("ftp://youtube.com/watch?v=abc")).toThrow("Invalid URL protocol")
  })

  it("rejects non-http protocols (file)", () => {
    // file URL parses but fails protocol check
    expect(() => validateUrl("file:///etc/passwd")).toThrow("Invalid URL protocol")
  })

  it("rejects javascript: URLs", () => {
    // javascript: protocol parses but fails the http/https protocol check
    expect(() => validateUrl("javascript:alert(1)")).toThrow("Invalid URL protocol")
  })

  it("rejects empty string", () => {
    expect(() => validateUrl("")).toThrow("Invalid URL format")
  })

  it("rejects extremely long URLs", () => {
    expect(() => validateUrl("https://youtube.com/watch?v=" + "a".repeat(2100))).toThrow("too long")
  })

  it("rejects URLs with newlines (HTTP request smuggling)", () => {
    expect(() => validateUrl("https://youtube.com/watch?v=abc\nHost: evil.com")).toThrow("URL contains invalid characters")
  })

  it("rejects strings that are not strings", () => {
    // @ts-expect-error - testing runtime behavior with invalid types
    expect(() => validateUrl(null)).toThrow("not a string")
    // @ts-expect-error - testing runtime behavior with invalid types
    expect(() => validateUrl(undefined)).toThrow("not a string")
    // @ts-expect-error - testing runtime behavior with invalid types
    expect(() => validateUrl(123)).toThrow("not a string")
  })
})
