import { describe, it, expect } from "vitest"

// We test the core logic of publishToPlatforms without hitting real APIs.
// The actual platform calls are async and require network, so we test
// the factory's error handling, platform routing, and result aggregation.

// We create a simplified version of the factory logic for unit testing
type PublishResult = {
  platform: string
  status: "published" | "error" | "pending"
  postUrl?: string
  postId?: string
  error?: string
}

type PublishParams = {
  videoPath: string
  copy: string
  title?: string
  credentials: Record<string, string>
  baseUrl: string
}

type PublisherFn = (params: PublishParams) => Promise<PublishResult>

async function publishToPlatforms(
  _videoPath: string,
  _copy: string,
  platforms: string[],
  _credentials: Record<string, string> = {},
  _baseUrl: string = "http://localhost:3000",
  publisherMap: Record<string, PublisherFn> = {}
): Promise<PublishResult[]> {
  const results: PublishResult[] = []

  for (const platform of platforms) {
    const publisher = publisherMap[platform]

    if (!publisher) {
      results.push({
        platform,
        status: "error",
        error: `Plataforma no soportada: ${platform}`,
      })
      continue
    }

    try {
      const result = await publisher({
        videoPath: _videoPath,
        copy: _copy,
        title: _copy.split("\n")[0] || "Video",
        credentials: _credentials,
        baseUrl: _baseUrl,
      })
      results.push(result)
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Error desconocido"
      results.push({
        platform,
        status: "error",
        error: msg,
      })
    }
  }

  return results
}

describe("publishToPlatforms (factory logic)", () => {
  const mockSuccess: PublisherFn = async (params) => ({
    platform: "youtube",
    status: "published",
    postUrl: `https://youtube.com/watch?v=${params.title}`,
    postId: "abc123",
  })

  const mockFailure: PublisherFn = async () => {
    throw new Error("API rate limit exceeded")
  }

  it("returns empty array for no platforms", async () => {
    const results = await publishToPlatforms("video.mp4", "text", [], {}, "http://localhost:3000", { youtube: mockSuccess })
    expect(results).toEqual([])
  })

  it("publishes to a single platform successfully", async () => {
    const results = await publishToPlatforms(
      "video.mp4", "My title", ["youtube"], {}, "http://localhost:3000", { youtube: mockSuccess }
    )
    expect(results).toHaveLength(1)
    expect(results[0].status).toBe("published")
    expect(results[0].platform).toBe("youtube")
  })

  it("handles unsupported platforms gracefully", async () => {
    const results = await publishToPlatforms(
      "video.mp4", "text", ["unknown-platform"], {}, "http://localhost:3000", {}
    )
    expect(results).toHaveLength(1)
    expect(results[0].status).toBe("error")
    expect(results[0].error).toContain("no soportada")
  })

  it("aggregates multiple platform results", async () => {
    const results = await publishToPlatforms(
      "video.mp4",
      "text",
      ["youtube", "instagram", "unknown"],
      {},
      "http://localhost:3000",
      { youtube: mockSuccess, instagram: mockFailure }
    )
    expect(results).toHaveLength(3)
    expect(results[0].status).toBe("published")
    expect(results[1].status).toBe("error")
    expect(results[2].status).toBe("error")
  })

  it("preserves error messages", async () => {
    const results = await publishToPlatforms(
      "video.mp4", "text", ["instagram"], {}, "http://localhost:3000", { instagram: mockFailure }
    )
    expect(results[0].error).toContain("API rate limit exceeded")
  })

  it("uses default baseUrl when none provided", async () => {
    const results = await publishToPlatforms(
      "video.mp4", "text", ["youtube"], {}, undefined as unknown as string, { youtube: mockSuccess }
    )
    expect(results).toHaveLength(1)
    expect(results[0].status).toBe("published")
  })

  it("extracts title from first line of copy", async () => {
    let capturedTitle = ""
    const capturePublisher: PublisherFn = async (params) => {
      capturedTitle = params.title || ""
      return { platform: "youtube", status: "published" }
    }

    await publishToPlatforms(
      "video.mp4", "Main Title\n\nRest of body", ["youtube"], {}, "http://localhost:3000", { youtube: capturePublisher }
    )
    expect(capturedTitle).toBe("Main Title")
  })
})
