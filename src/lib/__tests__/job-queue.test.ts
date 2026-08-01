import { describe, it, expect, vi, beforeEach } from "vitest"

const now = () => new Date("2026-08-01T12:00:00Z")

const {
  mockFindUnique,
  mockUpdate,
  mockCreate,
  mockFindMany,
  mockRemixUpdate,
  mockSocialCreate,
  mockRemixAsync,
  mockDownload,
  mockPublish,
} = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
  mockUpdate: vi.fn(),
  mockCreate: vi.fn(),
  mockFindMany: vi.fn(),
  mockRemixUpdate: vi.fn().mockResolvedValue({}),
  mockSocialCreate: vi.fn().mockResolvedValue({ count: 0 }),
  mockRemixAsync: vi.fn(),
  mockDownload: vi.fn(),
  mockPublish: vi.fn(),
}))

vi.mock("../db", () => ({
  prisma: {
    job: {
      findUnique: mockFindUnique,
      update: mockUpdate,
      findMany: mockFindMany,
      create: mockCreate,
    },
    remix: { update: mockRemixUpdate },
    socialPost: { createMany: mockSocialCreate },
  },
}))

vi.mock("../remixer-async", () => ({
  remixVideoAsync: mockRemixAsync,
}))
vi.mock("../downloader", () => ({
  downloadFromUrl: mockDownload,
}))
vi.mock("../publisher", () => ({
  publishVideo: mockPublish,
}))
vi.mock("../crypto", () => ({
  decryptJSON: vi.fn(() => ({})),
}))

import { enqueueJob, processJob, getStaleJobs } from "../job-queue"
import type { JobType, JobStatus } from "../job-queue"

function makeJob(overrides: Partial<{
  id: string; type: JobType; status: JobStatus; userId: string;
  payload: string; result: string | null
}> = {}) {
  return {
    id: overrides.id ?? "job-1",
    type: overrides.type ?? "remix",
    status: overrides.status ?? "pending",
    userId: overrides.userId ?? "user-1",
    payload: overrides.payload ?? JSON.stringify({}),
    result: overrides.result ?? null,
    error: null,
    progress: 0,
    retryCount: 0,
    completedAt: null,
    failedAt: null,
    createdAt: now(),
    updatedAt: now(),
    stats: null,
    ...overrides,
  }
}

describe("enqueueJob", () => {
  it("crea un job pending en DB con payload stringificado", async () => {
    const payload = { remixId: "r1", options: { aspectRatio: "9:16" } }
    mockCreate.mockResolvedValue(makeJob({ id: "job-new" }))

    const id = await enqueueJob("remix", "user-1", payload)

    expect(id).toBe("job-new")
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        type: "remix",
        userId: "user-1",
        payload: JSON.stringify(payload),
        status: "pending",
        retryCount: 0,
      },
    })
  })
})

describe("processJob", () => {
  const updates: Record<string, unknown>[] = []

  beforeEach(() => {
    updates.length = 0
    mockFindUnique.mockReset()
    mockUpdate.mockReset()
    mockRemixAsync.mockReset()
    mockDownload.mockReset()
    mockPublish.mockReset()

    mockUpdate.mockImplementation(async (args: { data: Record<string, unknown> }) => {
      updates.push(args.data)
      const data = args.data as { id?: string }
      return makeJob({ id: data.id ?? "job-x", ...(args.data as object) })
    })
  })

  it("procesa un job de tipo download exitosamente", async () => {
    const job = makeJob({
      id: "job-dl",
      type: "download",
      status: "pending",
      payload: JSON.stringify({ url: "https://x.com/v", remixId: "r-1" }),
    })
    mockFindUnique.mockResolvedValue(job)
    mockDownload.mockResolvedValue({
      filePath: "/uploads/video.mp4",
      meta: { platform: "instagram", title: "Título", thumbnail: "http://img.jpg" },
    })

    await processJob("job-dl")

    // Secuencia de updates: processing → done con stats
    const statuses = (updates as Array<Record<string, unknown>>).map((u) =>
      String(u.status ?? "unknown"),
    )
    expect(statuses).toContain("processing")
    expect(statuses).toContain("done")
    expect(mockDownload).toHaveBeenCalledOnce()
  })

  it("reintenta con backoff y falla después de maxRetries", async () => {
    const job = makeJob({
      id: "job-fail",
      type: "remix",
      status: "pending",
      payload: JSON.stringify({ absInput: "/x.mp4", remixId: "r-1" }),
    })
    mockFindUnique.mockResolvedValue(job)
    mockRemixAsync.mockRejectedValue(new Error("FFMPEG crash"))

    await expect(processJob("job-fail", undefined, {
      maxRetries: 2,
      baseDelayMs: 10,
      maxDelayMs: 50,
    })).rejects.toThrow("FFMPEG crash")

    const statuses = (updates as Array<Record<string, unknown>>).map((u) =>
      String(u.status ?? "unknown"),
    )
    expect(statuses.filter((s) => s === "retrying").length).toBeGreaterThanOrEqual(1)
    expect(statuses[statuses.length - 1]).toBe("failed")
    expect(mockRemixAsync).toHaveBeenCalledTimes(3)
  })

  it("ignora jobs que no están pending", async () => {
    const job = makeJob({ id: "job-done", status: "done" })
    mockFindUnique.mockResolvedValue(job)

    await processJob("job-done")

    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it("no procesa jobs inexistentes", async () => {
    mockFindUnique.mockResolvedValue(null)

    await processJob("missing")

    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it("escribe stats timing en job exitoso", async () => {
    const job = makeJob({
      id: "job-stats",
      type: "remix",
      payload: JSON.stringify({ absInput: "/x.mp4", remixId: "r-1" }),
    })
    mockFindUnique.mockResolvedValue(job)
    mockRemixAsync.mockResolvedValue({ outputFile: "remixed/out.mp4", duration: 10 })

    await processJob("job-stats")

    const doneUpdate = (updates as Array<Record<string, unknown>>).find(
      (u) => u.status === "done",
    ) as { stats: string } | undefined
    expect(doneUpdate).toBeDefined()
    expect(doneUpdate!).toHaveProperty("stats")
    const stats = JSON.parse(doneUpdate!.stats)
    expect(stats).toHaveProperty("processingTimeMs")
    expect(stats.processingTimeMs).toBeGreaterThanOrEqual(0)
  })
})

describe("getStaleJobs", () => {
  it("retorna ids de jobs pending antiguos", async () => {
    mockFindMany.mockResolvedValue([{ id: "job-a" }, { id: "job-b" }])
    const ids = await getStaleJobs(2)
    expect(ids).toEqual(["job-a", "job-b"])
    expect(mockFindMany).toHaveBeenCalledWith({
      where: {
        status: "pending",
        createdAt: { lte: expect.any(Date) },
      },
      select: { id: true },
      orderBy: { createdAt: "asc" },
      take: 5,
    })
  })
})
