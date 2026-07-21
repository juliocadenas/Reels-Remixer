import { describe, it, expect } from "vitest"
import { detectPlatform, extractVideoId } from "../platforms"

describe("detectPlatform", () => {
  it("detects YouTube watch URLs", () => {
    expect(detectPlatform("https://youtube.com/watch?v=dQw4w9WgXcQ")).toBe("youtube")
  })

  it("detects YouTube short URLs (youtu.be)", () => {
    expect(detectPlatform("https://youtu.be/dQw4w9WgXcQ")).toBe("youtube")
  })

  it("detects YouTube Shorts URLs", () => {
    expect(detectPlatform("https://youtube.com/shorts/abc123def45")).toBe("youtube")
  })

  it("detects YouTube embed URLs", () => {
    expect(detectPlatform("https://youtube.com/embed/dQw4w9WgXcQ")).toBe("youtube")
  })

  it("detects Instagram Reel URLs", () => {
    expect(detectPlatform("https://instagram.com/reel/CxYzAbCdEfG/")).toBe("instagram")
  })

  it("detects Instagram post URLs", () => {
    expect(detectPlatform("https://instagram.com/p/CxYzAbCdEfG/")).toBe("instagram")
  })

  it("detects Instagram TV URLs", () => {
    expect(detectPlatform("https://instagram.com/tv/CxYzAbCdEfG/")).toBe("instagram")
  })

  it("detects TikTok video URLs", () => {
    expect(detectPlatform("https://tiktok.com/@user/video/1234567890123456789")).toBe("tiktok")
  })

  it("detects TikTok short URLs (vm.tiktok.com)", () => {
    expect(detectPlatform("https://vm.tiktok.com/abc123/")).toBe("tiktok")
  })

  it("detects TikTok t/ URLs", () => {
    expect(detectPlatform("https://tiktok.com/t/abc123")).toBe("tiktok")
  })

  it("returns unknown for unsupported URLs", () => {
    expect(detectPlatform("https://vimeo.com/123456")).toBe("unknown")
  })

  it("returns unknown for random strings", () => {
    expect(detectPlatform("not a url at all")).toBe("unknown")
  })

  it("returns unknown for empty string", () => {
    expect(detectPlatform("")).toBe("unknown")
  })
})

describe("extractVideoId", () => {
  it("extracts YouTube video ID from watch URL", () => {
    expect(extractVideoId("https://youtube.com/watch?v=dQw4w9WgXcQ", "youtube")).toBe("dQw4w9WgXcQ")
  })

  it("extracts YouTube video ID from short URL", () => {
    expect(extractVideoId("https://youtu.be/dQw4w9WgXcQ", "youtube")).toBe("dQw4w9WgXcQ")
  })

  it("extracts YouTube video ID from Shorts URL", () => {
    expect(extractVideoId("https://youtube.com/shorts/abc123def45", "youtube")).toBe("abc123def45")
  })

  it("extracts Instagram Reel ID", () => {
    expect(extractVideoId("https://instagram.com/reel/CxYzAbCdEfG/", "instagram")).toBe("CxYzAbCdEfG")
  })

  it("extracts Instagram post ID", () => {
    expect(extractVideoId("https://instagram.com/p/CxYzAbCdEfG/", "instagram")).toBe("CxYzAbCdEfG")
  })

  it("extracts TikTok video ID", () => {
    expect(extractVideoId("https://tiktok.com/@user/video/1234567890123456789", "tiktok")).toBe("1234567890123456789")
  })

  it("returns null for unknown platform", () => {
    expect(extractVideoId("some string", "unknown")).toBeNull()
  })

  it("returns null when no match found", () => {
    expect(extractVideoId("https://youtube.com/watch", "youtube")).toBeNull()
  })
})
