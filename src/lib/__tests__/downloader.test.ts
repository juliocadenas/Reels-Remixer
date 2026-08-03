import { describe, it, expect, vi, beforeEach } from "vitest"
import { EventEmitter } from "events"
import { PassThrough } from "stream"
import { validateUrl, downloadFromUrl } from "../downloader"

const { mockExecFile, mockReaddirSync } = vi.hoisted(() => ({
  mockExecFile: vi.fn(),
  mockReaddirSync: vi.fn(),
}))

vi.mock("child_process", () => ({
  execFile: mockExecFile,
}))

vi.mock("fs", () => ({
  readdirSync: mockReaddirSync,
}))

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

describe("downloadFromUrl (async)", () => {
  const ytUrl = "https://youtube.com/watch?v=dQw4w9WgXcQ"
  const ytdlpJson = JSON.stringify({
    id: "dQw4w9WgXcQ",
    title: "Rick Astley - Never Gonna Give You Up",
    duration: 212,
    thumbnail: "http://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    uploader: "Rick Astley",
  })

  function makeChild() {
    const child = new EventEmitter() as EventEmitter & {
      stdout: PassThrough
      stderr: PassThrough
    }
    child.stdout = new PassThrough()
    child.stderr = new PassThrough()
    return child
  }

  beforeEach(() => {
    mockExecFile.mockReset()
    mockReaddirSync.mockReset()
    mockReaddirSync.mockReturnValue(["youtube-dQw4w9WgXcQ-1700000000000.mp4"])
    mockExecFile.mockImplementation((_cmd: string, args: string[], _opts: unknown, cb: (err: Error | null, stdout?: string, stderr?: string) => void) => {
      const child = makeChild()
      if (args.includes("--dump-json")) {
        setImmediate(() => cb(null, ytdlpJson, ""))
      } else {
        setImmediate(() => {
          child.stdout.write("[download]  42.3% of ~ 5.00MiB at 2.00MiB/s ETA 00:02\n")
          child.stdout.write("[download] 100% of 5.00MiB in 00:02 at 2.00MiB/s ETA 00:00\n")
          child.stdout.end()
        })
        setImmediate(() => cb(null, "", ""))
      }
      return child
    })
  })

  it("usa execFile async (no bloquea el event loop) y devuelve el resultado", async () => {
    const result = await downloadFromUrl(ytUrl)

    expect(mockExecFile).toHaveBeenCalledTimes(2)
    const downloadCall = mockExecFile.mock.calls[1]
    expect(downloadCall[1]).toContain("--newline")
    expect(result.filePath).toBe("uploads/youtube-dQw4w9WgXcQ-1700000000000.mp4")
    expect(result.meta.platform).toBe("youtube")
    expect(result.meta.videoId).toBe("dQw4w9WgXcQ")
    expect(result.meta.title).toBe("Rick Astley - Never Gonna Give You Up")
  })

  it("reporta progreso parseando las líneas [download] de yt-dlp", async () => {
    const progress: number[] = []
    await downloadFromUrl(ytUrl, (pct) => progress.push(pct))

    expect(progress).toContain(42.3)
    expect(progress).toContain(100)
  })

  it("rechaza cuando yt-dlp falla", async () => {
    mockExecFile.mockImplementation((_cmd: string, args: string[], _opts: unknown, cb: (err: Error | null, stdout?: string, stderr?: string) => void) => {
      const child = makeChild()
      if (args.includes("--dump-json")) {
        setImmediate(() => cb(null, ytdlpJson, ""))
      } else {
        setImmediate(() => cb(new Error("yt-dlp exited with code 1")))
      }
      return child
    })

    await expect(downloadFromUrl(ytUrl)).rejects.toThrow("yt-dlp exited with code 1")
  })
})
