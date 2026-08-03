import { describe, it, expect, vi, beforeEach } from "vitest"
import { POST } from "../route"
import { mockRequest } from "../../../../__test_utils__/mock-request"

const { mockDownload, mockGetSession, mockRemixCreate, mockRateCheck, mockGetClientIp, mockEnqueueJob } = vi.hoisted(() => ({
  mockDownload: vi.fn(),
  mockGetSession: vi.fn(),
  mockRemixCreate: vi.fn().mockResolvedValue({ id: "remix-1" }),
  mockRateCheck: vi.fn().mockReturnValue({ success: true, resetIn: 0 }),
  mockGetClientIp: vi.fn().mockReturnValue("127.0.0.1"),
  mockEnqueueJob: vi.fn().mockResolvedValue("job-1"),
}))

vi.mock("../../../../lib/downloader", () => ({
  downloadFromUrl: mockDownload,
}))
vi.mock("../../../../lib/auth", () => ({
  getSession: mockGetSession,
}))
vi.mock("../../../../lib/rate-limiter", () => ({
  rateLimiters: {
    download: { check: mockRateCheck },
  } as unknown as Record<string, unknown>,
  getClientIp: mockGetClientIp,
}))
vi.mock("../../../../lib/job-queue", () => ({
  enqueueJob: mockEnqueueJob,
}))
vi.mock("../../../../lib/db", () => ({
  prisma: {
    remix: { create: mockRemixCreate },
  },
}))

const mockResult = {
  filePath: "/storage/uploads/video-123.mp4",
  meta: { platform: "instagram", title: "Test reel", thumbnail: null },
}

describe("/api/download POST", () => {
  const validUrl = "https://instagram.com/reel/abc123"

  beforeEach(() => {
    mockDownload.mockReset()
    mockDownload.mockResolvedValue(mockResult as never)
    mockGetSession.mockResolvedValue({
      user: { id: "user-123", email: "u@agency.local" },
    } as never)
    mockRateCheck.mockReturnValue({ success: true, resetIn: 0 })
    mockRemixCreate.mockClear()
    mockRemixCreate.mockResolvedValue({ id: "remix-1" })
    mockEnqueueJob.mockClear()
    mockEnqueueJob.mockResolvedValue("job-1")
  })

  it("retorna 400 si URL no es válida", async () => {
    const res = await POST(mockRequest({ body: { url: "not-a-url" } }))
    expect(res.status).toBe(400)
    expect(mockDownload).not.toHaveBeenCalled()
  })

  it("retorna 429 cuando rate limited", async () => {
    mockRateCheck.mockReturnValue({ success: false, resetIn: 12000 })
    const res = await POST(mockRequest({ body: { url: validUrl } }))
    expect(res.status).toBe(429)
  })

  it("descarga + guarda remix cuando está autenticado", async () => {
    const res = await POST(mockRequest({ body: { url: validUrl } }))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.success).toBe(true)
    expect(json.remixId).toBe("remix-1")
    expect(json.filePath).toBe(mockResult.filePath)
    expect(mockDownload).toHaveBeenCalledWith(validUrl)
  })

  it("funciona sin sesión (modo anónimo), sin crear remix", async () => {
    mockGetSession.mockResolvedValue(null)
    const res = await POST(mockRequest({ body: { url: validUrl } }))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.success).toBe(true)
    expect(json.remixId).toBeUndefined()
    expect(mockRemixCreate).not.toHaveBeenCalled()
  })

  it("modo async encola un job y devuelve jobId (sin descargar aún)", async () => {
    const res = await POST(mockRequest({ body: { url: validUrl, async: true } }))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.async).toBe(true)
    expect(json.jobId).toBe("job-1")
    expect(json.remixId).toBe("remix-1")
    expect(mockDownload).not.toHaveBeenCalled()
    expect(mockRemixCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user-123",
        sourceUrl: validUrl,
        platform: "instagram",
        status: "downloading",
      }),
    })
    expect(mockEnqueueJob).toHaveBeenCalledWith("download", "user-123", {
      url: validUrl,
      remixId: "remix-1",
    })
  })

  it("modo async sin sesión cae al flujo síncrono", async () => {
    mockGetSession.mockResolvedValue(null)
    const res = await POST(mockRequest({ body: { url: validUrl, async: true } }))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.async).toBeUndefined()
    expect(mockDownload).toHaveBeenCalled()
    expect(mockEnqueueJob).not.toHaveBeenCalled()
  })
})
